/** A cart with trays that goods lie on. */
import { rng } from '../../math/random/rng';
import { upon } from '../frames';
import { type Good, type GoodId, typeOf } from '../goods';
import type { Kind, Solid } from '../kind';
import { goodsField } from '../loose/field';
import type { Pose } from '../types';
import { rowsOn } from './parts/rows';

export interface TrolleySet extends Record<string, number | string> {
  trays: number;
  load: GoodId;
  look: number;
}

/** Its trays (m): along x and y, how thick, and how high the lowest and the top one are. The tubes stand at the ends of them, at one end as high as the handle. */
export const TROLLEY = { deep: 0.7, long: 1, tray: 0.025, low: 0.248, top: 0.87, tube: 0.03, handle: 1.105, wheel: 0.16 };

export const traysOf = (trays: number): number[] => Array.from({ length: trays }, (_, i) => TROLLEY.low + ((TROLLEY.top - TROLLEY.low) * i) / (trays - 1));

const trayAt = (z: number): Solid => ({ part: 'tray', shape: 'box', at: upon(z - TROLLEY.tray), size: [TROLLEY.deep, TROLLEY.long, TROLLEY.tray], top: true });

/** No more goods than this to begin with. */
const MOST = 24;

/** On the top tray first. */
const places = ({ trays, look }: TrolleySet, good: Pick<Good, 'size'>): Pose[] => traysOf(trays).reverse().flatMap((z, i) => rowsOn(trayAt(z), good, rng(709 * look + i)));

export const trolley: Kind<TrolleySet> = {
  id: 'trolley',
  group: 'storage',
  label: 'Trolley',
  hint: 'A cart with trays',
  fields: {
    trays: { type: 'number', label: 'Trays', min: 2, max: 3, step: 1, start: 2, unit: '' },
    load: goodsField('load', { label: 'Loaded with', options: [['blank', 'Metal blocks'], ['bar', 'Round bars'], ['box', 'Small boxes'], ['none', 'Nothing']], start: 'blank' }),
    look: { type: 'number', label: 'Looks', min: 1, max: 8, step: 1, start: 1, unit: '' },
  },
  solids({ set: { trays } }) {
    const { deep, long, tube, handle, top, wheel, low, tray } = TROLLEY, x = deep / 2 - 0.09, y = long / 2 - 0.12;
    return [
      ...traysOf(trays).reverse().map(trayAt),
      ...[1, -1].map((s): Solid => ({ part: s > 0 ? 'handle' : 'frame', shape: 'box', at: upon(low - tray - 0.03, 0, s * (long / 2 + tube / 2)), size: [deep, tube, (s > 0 ? handle : top) - low + tray + 0.03] })),
      ...[[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]): Solid => ({ part: 'wheel', shape: 'box', at: upon(0, i * x, j * y), size: [0.06, wheel, low - tray] })),
    ];
  },
  stands: () => [1, -1].flatMap((s) => [0, 0.3, -0.3].map((y) => ({ x: s * (TROLLEY.deep / 2 + 0.35), y, yaw: s > 0 ? Math.PI : 0 }))),
  nests: ({ set }, good) => places(set, good),
  // On the top tray, from the front; the others are free for what is done.
  stock({ set }) {
    const { load } = set;
    return load === 'none' ? [] : places(set, typeOf(load)).filter((p) => p.z > TROLLEY.top - 0.01).reverse().slice(0, MOST).map((at) => ({ what: load, at }));
  },
};
