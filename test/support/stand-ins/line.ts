/** Stand-ins for what goes into a line: shaped as others need to know them, and the straight ones run like a belt. */
import { belt } from '@/core/site/belts/belt';
import { out, upon } from '@/core/site/frames';
import type { GoodId } from '@/core/site/goods';
import type { ChoiceField, GroupId, Kind, NumberField, Port, Solid } from '@/core/site/kind';
import type { Pose } from '@/core/site/types';

interface Size {
  width: number;
  height: number;
  side?: string;
}

const like: Kind = belt, { width, height, speed } = belt.fields, sizes = { width, height, speed };
const metres = (label: string, min: number, max: number, start: number): NumberField => ({ type: 'number', label, min, max, step: 0.05, start, unit: 'm' });
const side: ChoiceField = { type: 'choice', label: 'Side', options: [['left', 'Left'], ['right', 'Right']], start: 'left' };
const handOf = (set: Size): number => (set.side === 'right' ? -1 : 1);

const deck = (at: Pose, long: number, set: Size): Solid => ({ part: 'deck', shape: 'box', at: { ...at, z: at.z - 0.12 }, size: [long, set.width + 0.08, 0.12], top: true });

/** A belt that is always `long`. */
function through(id: string, group: GroupId, label: string, long: number, takes?: readonly GoodId[]): Kind {
  type It = Parameters<Kind['solids']>[0];
  type Now = Parameters<NonNullable<Kind['runs']>['step']>[0];
  const as = (it: It): It => ({ ...it, set: { ...it.set, length: long, hold: false } }), seen = (now: Now): Now => Object.create(now, { it: { value: as(now.it) } }), runs = like.runs!;
  return {
    id, group, label, hint: 'Stands in', fields: sizes, ...(takes && { takes }),
    solids: (it) => like.solids(as(it)), ports: (it) => like.ports!(as(it)), opens: (it) => like.opens!(as(it)),
    runs: {
      start: (it) => runs.start(as(it)), step: (now) => runs.step(seen(now)), says: (m, it) => runs.says(m, as(it)), adapt: (now) => runs.adapt!(seen(now)),
      room: (now, port, good) => runs.room!(seen(now), port, good), enter: (now, good, port, over) => runs.enter!(seen(now), good, port, over),
    },
  };
}

/** Two lanes that meet near the middle, the second one at 45 degrees. */
function fork(id: 'merge' | 'split', label: string): Kind {
  const main = through(id, 'belts', label, 1.4), joins = id === 'merge';
  const arm = (set: Size): Pose => out(upon(set.height, joins ? 0.2 : -0.2), upon(0, 0, 0, handOf(set) * (joins ? 0.75 : 0.25) * Math.PI));
  const port = (set: Size): Port => { const end = out(arm(set), upon(0, 1, 0, joins ? Math.PI : 0)); return { id: 'side', way: joins ? 'in' : 'out', at: { ...end, z: set.height }, width: set.width }; };
  return {
    ...main, fields: { side, ...sizes }, opens: undefined,
    ports(it) { const [from, to] = main.ports!(it); return joins ? [from, port(it.set), to] : [from, to, port(it.set)]; },
    solids: (it) => [...main.solids(it), deck({ ...out(arm(it.set), upon(0, 0.5)), z: it.set.height }, 1, it.set)],
  };
}

const curve: Kind = {
  id: 'curve', group: 'belts', label: 'Curve', hint: 'Stands in', fields: { side, radius: metres('Radius', 0.3, 3, 0.8), ...sizes },
  ports({ set }) {
    const r = (set.radius + set.width / 2) / 2, hand = handOf(set);
    return [{ id: 'in', way: 'in', at: upon(set.height, -r, -hand * r), width: set.width }, { id: 'out', way: 'out', at: upon(set.height, r, hand * r, (hand * Math.PI) / 2), width: set.width }];
  },
  solids({ set }) {
    const R = set.radius + set.width / 2, hand = handOf(set), a = Math.PI / 8, long = 2 * (R + set.width / 2 + 0.04) * Math.tan(a / 2);
    return [0.5, 1.5, 2.5, 3.5].map((i) => deck(upon(set.height, -R / 2 + R * Math.sin(i * a), hand * (R / 2 - R * Math.cos(i * a)), hand * i * a), long, set));
  },
};

const within = (h: number): number => Math.min(Math.max(h, 0.3), 1.2);
const slope: Kind = {
  id: 'slope', group: 'belts', label: 'Slope', hint: 'Stands in', fields: { length: metres('Length', 1.5, 12, 2), rise: metres('Rise', -0.6, 0.6, 0.3), ...sizes },
  ports: ({ set }) => [{ id: 'in', way: 'in', at: upon(set.height, -set.length / 2), width: set.width }, { id: 'out', way: 'out', at: upon(within(set.height + set.rise), set.length / 2), width: set.width }],
  solids: ({ set }) => [0.5, 1.5, 2.5, 3.5].map((i) => deck(upon(within(set.height + (set.rise * i) / 4), set.length * (i / 4 - 0.5)), set.length / 4, set)),
};

export const LINE: readonly Kind[] = [curve, slope, { ...like, id: 'rollers', label: 'Rollers', takes: ['carton', 'box', 'tote'] }, fork('merge', 'Merge'), fork('split', 'Split')];

/** What is turned down leaves it at its side; someone can watch over it. */
const inspection: Kind = {
  ...through('inspection', 'machines', 'Inspection', 1.31), opens: undefined, stands: () => [{ x: 0, y: -0.9, yaw: Math.PI / 2 }],
  ports(it) { const [from, to] = like.ports!({ ...it, set: { ...it.set, length: 1.31 } }); return [from, { id: 'side', way: 'out', at: upon(it.set.height, 0.2, it.set.width / 2 + 0.04, Math.PI / 2), width: it.set.width }, to]; },
};
export const INLINE: readonly Kind[] = [through('sealer', 'machines', 'Carton sealer', 1.78, ['carton', 'box']), inspection];
