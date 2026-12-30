/** A nozzle on a post that glue comes out of, pumped from a barrel behind it: a robot leads a pane of glass past it before it puts that on a unit. */
import { flat } from '../frames';
import type { Kind, Solid } from '../kind';

export interface GluerMemory {
  /** So long glue still comes when nobody asks for more (s). */
  on: number;
}

/** From its tip back: the nozzle, the arm that has it, the post, and the barrel under its pump (m). */
export const GLUER = { tip: { long: 0.09, wide: 0.018 }, arm: 0.42, thick: 0.08, post: 0.12, over: 0.14, pump: { x: -1.06, long: 0.78, wide: 0.78, high: 1.56 } };
const LASTS = 0.15;

export const gluer: Kind<{ height: number }, GluerMemory> = {
  id: 'gluer',
  group: 'machines',
  label: 'Glue nozzle',
  hint: 'Robots lead pieces past it that are glued on',
  fields: {
    height: { type: 'number', label: 'Height', min: 1, max: 2, step: 0.05, start: 1.6, unit: 'm' },
  },
  solids({ set: { height } }) {
    const { tip, arm, thick, post, over, pump } = GLUER, box = (part: string, x: number, z: number, size: Solid['size']): Solid => ({ part, shape: 'box', at: { ...flat(x), z }, size });
    return [
      box('nozzle', -tip.long / 2, height - tip.wide / 2, [tip.long, tip.wide, tip.wide]),
      box('nozzle', -(tip.long + arm) / 2, height - thick / 2, [arm - tip.long, thick, thick]),
      box('post', -arm - post / 2, 0, [post, post, height + over]),
      box('pump', pump.x, 0, [pump.long, pump.wide, pump.high]),
    ];
  },
  glues: ({ set: { height } }) => [0, 0, height],
  runs: {
    start: () => ({ on: 0 }),
    step({ m, dt }) {
      m.on = Math.max(0, m.on - dt);
    },
    told({ m }, order) {
      if (order === 'glue') m.on = LASTS;
    },
    says: ({ on }) => (on ? { state: 'works', text: 'Glue comes' } : { state: 'waits', text: 'Waits for a robot with a piece to glue' }),
  },
};
