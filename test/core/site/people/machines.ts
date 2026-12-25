/** The least a machine can be that somebody tends: a press with a place on its table, and one that holds a round bar by its end. */
import type { Good } from '@/core/site/goods';
import type { Kind, Solid } from '@/core/site/kind';
import type { Behaviour } from '@/core/site/run/behaviour';
import type { Pose } from '@/core/site/types';

interface Set extends Record<string, number | boolean> {
  cycle: number;
  auto: boolean;
}

interface Memory {
  good: string;
  /** Seconds the part has lain there, and until it is done. */
  lain: number;
  left: number;
  works: boolean;
}

const box = (part: string, [x, y, z]: readonly [number, number, number], size: Solid['size']): Solid => ({ part, shape: 'box', at: { x, y, z, yaw: 0 }, size });

function runs(nest: Pose, takes: Good['what']): Behaviour<Set, Memory> {
  const here = (now: { goods(): Good[] }) => now.goods()[0];
  return {
    start: () => ({ good: '', lain: 0, left: 0, works: false }),
    lay: (now, good) => (here(now) || good.what !== takes || good.done.length ? null : nest),
    laid({ m, it }, good) {
      [m.good, m.lain, m.left] = [good.id, 0, it.set.cycle];
    },
    frees: ({ m }) => !m.works,
    step(now) {
      const { m, it, dt } = now, good = here(now);
      if (!good) m.good = '';
      else if (m.works) {
        m.left -= dt;
        if (m.left > 0) return;
        m.works = false;
        good.done = [...good.done, 'pressed'];
      } else if (!good.done.length && (m.lain += dt) > 3 && it.set.auto) m.works = true;
    },
    says: ({ good, works, left }) =>
      works ? { state: 'works', text: `Presses, ${Math.ceil(left)} s left` } : !good ? { state: 'waits', text: 'Waits for a part' } : left > 0 ? { state: 'waits', text: 'Waits to be started' } : { state: 'blocked', text: 'Done, waits to be emptied' },
    orders: ({ good, works, left }) => (good && !works && left > 0 ? [{ id: 'start', label: 'Start' }] : []),
    told({ m }, order) {
      if (order === 'start' && m.good && m.left > 0) m.works = true;
    },
    adapt: () => {},
  };
}

const NEST: Pose = { x: 0.12, y: 0, z: 0.9, yaw: 0 };
const fields: Kind<Set>['fields'] = { cycle: { type: 'number', label: 'Cycle', min: 1, max: 60, step: 1, start: 10, unit: 's' }, auto: { type: 'switch', label: 'Starts by itself', start: true } };

export const press: Kind<Set, Memory> = {
  id: 'press', group: 'machines', label: 'Press', hint: 'Presses metal blocks', fields,
  solids: () => [box('table', [0, 0, 0], [0.7, 1, 0.9]), box('frame', [-0.25, 0, 0.9], [0.2, 1, 1]), box('panel', [0.3, 0.42, 0.9], [0.1, 0.16, 0.4])],
  stands: () => [{ x: 0.75, y: 0, yaw: Math.PI }],
  nests: () => [NEST],
  runs: runs(NEST, 'blank'),
};

/** The bar lies along the machine, its lower end in the chuck. */
const HELD: Pose = { x: 0.37, y: -0.094, z: 0.991, yaw: 0, tilt: 0, roll: -Math.PI / 2 };

export const spindle: Kind<Set, Memory> = {
  id: 'spindle', group: 'machines', label: 'Spindle', hint: 'Turns round bars', fields,
  solids: () => [box('bed', [0.2, 0, 0], [1.2, 1.4, 0.85]), box('chuck', [0.37, -0.154, 0.89], [0.2, 0.12, 0.2]), box('jaw', [0.37, -0.079, 1.021], [0.03, 0.03, 0.04])],
  stands: () => [{ x: 1.077, y: 0.092, yaw: Math.PI }],
  nests: () => [HELD],
  runs: runs(HELD, 'bar'),
};
