/** Holds a part that robots go all over with a tool: they sand, paint or scan it, one after the other, and then it is changed for the next. */
import type { Kind, Made } from '../kind';
import type { Say } from '../run/behaviour';
import { into } from '../frames';
import { DONE } from '../surface/finishes';
import { countOf } from '../surface/patch';
import { SHAPES } from '../surface/shapes';
import { QUIET, type Work, gets, goesOn, newWork, renewed } from '../surface/work';
import { type HolderSet, builtOf, keyOf } from './holder/size';

export interface HolderMemory extends Work {
  /** What it holds, and how. */
  as: string;
}

function says(m: HolderMemory, { set }: Made<HolderSet>): Say {
  if (m.is !== 'there') return { state: 'waits', text: 'The next part comes', coming: true };
  if (!m.job) return { state: 'waits', text: 'Waits for a robot to work on it' };
  const [doing, done] = DONE[m.job], share = Math.floor((100 * (m.done[m.job] ?? 0)) / countOf(builtOf(set).patch));
  return m.still >= QUIET ? { state: 'waits', text: `Waits to be ${done}${share ? `, ${share}% is` : ''}` } : { state: 'works', text: `${doing}, ${share}% done` };
}

export const holder: Kind<HolderSet, HolderMemory> = {
  id: 'holder',
  group: 'machines',
  label: 'Part holder',
  hint: 'Holds a part that robots sand, paint or scan',
  fields: {
    part: { type: 'choice', label: 'Part', options: Object.entries(SHAPES).map(([id, { label }]) => [id, label] as const), start: 'panel' },
    length: { type: 'number', label: 'Length', min: 0.4, max: 2.4, step: 0.1, start: 1.2, unit: 'm' },
    width: { type: 'number', label: 'Width', min: 0.3, max: 1.4, step: 0.05, start: 0.8, unit: 'm' },
    lean: { type: 'number', label: 'Leans', hint: '0 lies flat, 90 stands upright', min: 0, max: 90, step: 5, start: 60, unit: '°' },
    low: { type: 'number', label: 'Lower edge', hint: 'How high it is', min: 0.2, max: 1.2, step: 0.05, start: 0.6, unit: 'm' },
    every: { type: 'number', label: 'Time to change parts', min: 5, max: 300, step: 5, start: 15, unit: 's' },
  },
  solids: ({ set }) => builtOf(set).solids,
  grips: ({ set: { length } }) => [1, -1].map((s, i) => ({ field: 'length', per: 1, at: { x: 0, y: (s * length) / 2, yaw: (s * Math.PI) / 2 }, across: 1 - i })),
  surface: ({ set }) => builtOf(set).patch,
  runs: {
    start: ({ set }) => ({ ...newWork(), as: keyOf(set) }),
    step: (now) => goesOn(now, builtOf(now.it.set).patch, now.it.set.every),
    says,
    stroke(now, { finish, p, way }) {
      const { x, y } = into(now.at, { x: p[0], y: p[1], yaw: 0 }), to = into({ x: 0, y: 0, yaw: now.at.yaw }, { x: way[0], y: way[1], yaw: 0 });
      return gets(now, builtOf(now.it.set).patch, { finish, p: [x, y, p[2]], way: [to.x, to.y, way[2]] });
    },
    // Another part, or the same one held another way, is begun anew.
    adapt({ m, it: { set } }) {
      if (m.as === keyOf(set)) return;
      renewed(m);
      m.as = keyOf(set);
    },
  },
};
