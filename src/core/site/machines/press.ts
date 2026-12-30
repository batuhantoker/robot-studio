/** A small hydraulic press: someone lays a metal block in its tool, and once nothing is in the light before it any more it presses the block into shape. */
import { flat, into, turned, upon } from '../frames';
import type { Kind, Made, Solid } from '../kind';
import { isAs } from '../loose/all';
import type { Now, Order, Say } from '../run/behaviour';
import { boxOf } from '../run/lay';
import { covers, overlap } from '../solids';
import type { Pose } from '../types';
import { BEGUN, PAUSE } from './cnc/tended';
import { BED, FRAME, HEAD, LIGHT, LOWER, MIDDLE, NEST, OPEN, PANEL, RAM, THROAT, UPPER } from './press/size';
import { LEAST, MEETS, downAt, rises } from './press/stroke';

export interface PressSet extends Record<string, number | boolean> {
  cycle: number;
  auto: boolean;
}

export interface PressMemory {
  /** What lies in it. */
  has: '' | 'raw' | 'done';
  /** Seconds of its stroke that have gone by, 0 with the ram at the top; how long all of it takes, as it was set when it began; and whether it goes on now. */
  t: number;
  cycle: number;
  runs: boolean;
  /** Something is in the light, and for how long nothing has been while it waited to go on (s). */
  crossed: boolean;
  clear: number;
  /** Someone has stopped it, so it doesn't go on by itself. */
  held: boolean;
}

export const IDLE: PressMemory = { has: '', t: 0, cycle: 20, runs: false, crossed: false, clear: 0, held: false };
const DONE = 'pressed', TAKEN = [DONE, 'milled', BEGUN];
/** The light before the tools. */
const BEAMS: Solid = { part: 'light', shape: 'box', at: upon(LIGHT.low, LIGHT.x), size: [0.02, 2 * LIGHT.half, LIGHT.high - LIGHT.low] };

const isOpen = (m: PressMemory): boolean => m.t === 0 && !m.runs;

/** Goods in someone's hands, and whoever stands there; a bare hand or gripper isn't known here, for those there is the pause. */
const isCrossed = ({ id, at, around }: Now): boolean =>
  around.bodies().some((b) => { const p = into(at, flat(b.x, b.y)); return covers(BEAMS, p.x, p.y, b.r); })
  || around.allGoods().some((g) => g.on !== id && Math.hypot(around.where(g).x - at.x, around.where(g).y - at.y) < 1 && overlap(BEAMS, boxOf(g, into(at, around.where(g)))) > 0);

const lefts = ({ t, cycle }: PressMemory): string => `${Math.max(1, Math.ceil(cycle - t - 1e-6))} s`;

function says(m: PressMemory, it: Made<PressSet>): Say {
  const begun = m.t > 0;
  if (m.runs) return { state: 'works', text: `Pressing, ${lefts(m)} left` };
  if (!begun && m.has === 'done') return { state: 'blocked', text: 'Done, waits to be emptied' };
  if (!begun && !m.has) return { state: 'waits', text: 'Waits for a metal block' };
  if (m.crossed) return begun ? { state: 'blocked', text: 'Stopped, something is in the light' } : { state: 'waits', text: 'Waits until the light is clear' };
  if (m.held || !it.set.auto) return begun ? { state: 'off', text: `Stopped, ${lefts(m)} left` } : { state: 'waits', text: 'Waits to be started' };
  return { state: 'works', text: `${begun ? 'Goes on' : 'Starts'} in ${Math.max(1, Math.ceil(PAUSE - m.clear - 1e-6))} s` };
}

const orders = (m: PressMemory): Order[] =>
  (m.runs ? [{ id: 'stop', label: 'Stop' }] : m.t > 0 || m.has === 'raw' ? [{ id: 'start', label: 'Start' }] : []);

function solids(_it: Made<PressSet>, m: PressMemory = IDLE): Solid[] {
  const { back, front, wide } = FRAME, down = downAt(m.t, m.cycle), tall = HEAD.low - BED, [cut, deep] = [LOWER.cut[0] / 2, LOWER.cut[1]], rim = (LOWER.wide - deep) / 2;
  const box = (part: string, [x0, x1]: [number, number], y: number, z: number, [w, h]: [number, number], moves?: true): Solid =>
    ({ part, shape: 'box', at: upon(z, (x0 + x1) / 2, y), size: [x1 - x0, w, h], ...(moves && { moves }) });
  const about = (long: number): [number, number] => [MIDDLE - long / 2, MIDDLE + long / 2];
  return [
    box('base', [back, front], 0, 0, [wide, BED]),
    box('frame', [back, THROAT], 0, BED, [wide, tall]),
    box('head', [back, HEAD.front], 0, HEAD.low, [wide, HEAD.high - HEAD.low]),
    ...[-1, 1].map((s) => box('guard', [THROAT, front], s * (wide / 2 - 0.006), BED, [0.012, tall])),
    ...[-1, 1].map((s) => box('light', [LIGHT.x - LIGHT.post / 2, LIGHT.x + LIGHT.post / 2], s * (LIGHT.half + LIGHT.post / 2), LIGHT.from, [LIGHT.post, LIGHT.to - LIGHT.from])),
    box('lower tool', about(LOWER.long), 0, BED, [LOWER.wide, NEST - BED]),
    // The edges of the nest, but for the one behind the block, which nothing can come to.
    ...[-1, 1].map((s) => box('lower tool', about(LOWER.long), (s * (LOWER.wide - rim)) / 2, NEST, [rim, LOWER.nest])),
    box('lower tool', [MIDDLE + cut, MIDDLE + LOWER.long / 2], 0, NEST, [deep, LOWER.nest]),
    box('upper tool', about(UPPER.long), 0, OPEN - down, [UPPER.wide, UPPER.high], true),
    box('ram', about(RAM.long), 0, OPEN + UPPER.high - down, [RAM.wide, RAM.high], true),
    box('panel', [PANEL.x - PANEL.deep / 2, PANEL.x + PANEL.deep / 2], PANEL.y, PANEL.z - PANEL.high / 2, [PANEL.wide, PANEL.high]),
  ];
}

/** With its long side from the front to the back, either way round. */
const lies = ({ yaw }: Pose): Pose => upon(NEST, MIDDLE, 0, Math.abs(turned(yaw)) > Math.PI / 2 ? Math.PI : 0);

export const press: Kind<PressSet, PressMemory> = {
  id: 'press',
  group: 'machines',
  label: 'Press',
  hint: 'Presses a metal block into shape',
  fields: {
    cycle: { type: 'number', label: 'Time a part', min: LEAST, max: 120, step: 1, start: 20, unit: 's' },
    auto: { type: 'switch', label: 'Starts by itself', start: true },
  },
  solids,
  // So far off that what they hold isn't in the light.
  stands: () => [{ x: LIGHT.x + 0.53, y: 0, yaw: Math.PI }],
  takes: ['blank'],
  nests: (_it, good) => (isAs(good.what, 'blank') ? [0, Math.PI].map((yaw) => upon(NEST, MIDDLE, 0, yaw)) : []),
  runs: {
    start: ({ set: { cycle } }) => ({ ...IDLE, cycle }),
    step(now) {
      const { m, dt, it: { set: { cycle, auto } } } = now, [good] = now.goods();
      m.has = !good ? '' : good.done.includes(DONE) ? 'done' : 'raw';
      m.crossed = isCrossed(now);
      if (m.t === 0) m.cycle = cycle;
      // On its way up it can hurt nobody.
      if (m.runs && m.crossed && m.t < rises(m.cycle)) m.runs = false;
      m.clear = !m.runs && !m.crossed && !m.held && auto && (m.t > 0 || m.has === 'raw') ? m.clear + dt : 0;
      if (m.clear >= PAUSE) [m.runs, m.clear] = [true, 0];
      else if (m.runs) m.t += dt;
      if (good && m.has === 'raw' && m.t >= MEETS) [good.done, m.has] = [[...good.done, DONE], 'done'];
      if (m.t >= m.cycle) [m.t, m.runs] = [0, false];
    },
    says,
    lay: (now, good, at) => (isOpen(now.m) && !now.goods().length && isAs(good.what, 'blank') && !TAKEN.some((d) => good.done.includes(d)) ? lies(at) : null),
    laid: ({ m }) => void Object.assign(m, { has: 'raw', clear: 0, held: false }),
    frees: ({ m }) => isOpen(m),
    orders,
    told({ m }, order) {
      if (!orders(m).some((o) => o.id === order)) return;
      Object.assign(m, { runs: order === 'start', held: order === 'stop', clear: 0 });
    },
    // Another time a part counts from the next one on.
    adapt() {},
  },
};
