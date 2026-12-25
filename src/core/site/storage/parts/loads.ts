/** What stands in a pallet rack: which place has a pallet, and what is on it. */
import { rng, uniform } from '../../../math/random/rng';
import { HIGH, PALLET } from './stack';

export interface RackSet extends Record<string, number> {
  bays: number;
  levels: number;
  gap: number;
  wide: number;
  filled: number;
  look: number;
}

/** Depth over the uprights, how wide one is, and how high a beam (m). */
export const RACK = { depth: 1.1, post: 0.1, beam: 0.1 };
/** The uprights go on above the last beam, and a load is lifted over the beam in front of it (m). */
const ABOVE = 0.6, LIFT = 0.1;

/** Between two uprights: 0.9 m for each pallet. */
export const clearOf = ({ wide }: RackSet): number => 0.9 * wide;
/** A bay with one upright, which it shares with the next one. */
export const bayOf = (set: RackSet): number => clearOf(set) + RACK.post;
export const highOf = ({ levels, gap }: RackSet): number => (levels - 1) * gap + ABOVE;

/** What pallets are loaded with, and how high a layer of it is (m). */
export const LOADS = { carton: { high: 0.3 }, large: { high: 0.45 }, tote: { high: 0.22 }, crate: { high: 0.85 } } as const;
export type LoadId = keyof typeof LOADS;

export interface Load {
  what: LoadId;
  layers: number;
}

/** One place for a pallet, by the middle of its underside. */
export interface Slot {
  level: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** What is drawn on the pallet there; null where none stands. */
  load: Load | null;
  /** The pallet that goods are taken from. */
  open: boolean;
}

export const heightOf = ({ what, layers }: Load): number => PALLET.high + layers * LOADS[what].high;

/** Loads by how often they are seen. */
const OFTEN: readonly LoadId[] = ['carton', 'carton', 'carton', 'large', 'large', 'tote', 'tote', 'crate'];

function loadFor(room: number, next: () => number): Load {
  const what = OFTEN[Math.floor(next() * OFTEN.length)], most = Math.floor(room / LOADS[what].high + 1e-6);
  if (most < 1) return { what: 'tote', layers: Math.max(1, Math.floor(room / LOADS.tote.high)) };
  return { what, layers: what === 'crate' ? 1 : Math.max(1, most - (next() < 0.35 ? 1 : 0)) };
}

/** How high a load may be over its pallet, so that it still goes in under the next beam. */
export const roomIn = ({ gap }: RackSet): number => Math.min(gap - RACK.beam - LIFT, HIGH) - PALLET.high;

/** Every place in it. The floor is filled first, then the rest in no order; `filled` is the share that is taken. */
export function slotsOf(set: RackSet): Slot[] {
  const { bays, levels, wide, filled, look } = set, next = rng(977 * look), clear = clearOf(set), air = (clear - wide * PALLET.wide) / (wide + 1), room = roomIn(set);
  const middle = Math.floor(bays / 2), all = Array.from({ length: bays * levels * wide }, (_, k) => {
    const level = Math.floor(k / (bays * wide)), bay = Math.floor(k / wide) % bays, i = k % wide, open = !level && bay === middle && i === Math.floor((wide - 1) / 2);
    const y = (bay - (bays - 1) / 2) * bayOf(set) - clear / 2 + air + PALLET.wide / 2 + i * (PALLET.wide + air);
    const off = open ? 0 : uniform(next, -0.02, 0.02), yaw = open ? 0 : uniform(next, -0.012, 0.012);
    return { slot: { level, x: off, y: y + off / 2, z: level * set.gap, yaw, load: loadFor(room, next), open }, order: open ? -1 : next() + (level ? 0.6 : 0) };
  });
  const taken = new Set([...all].sort((a, b) => a.order - b.order).slice(0, Math.ceil((filled / 100) * all.length)));
  return all.map((s) => (taken.has(s) ? s.slot : { ...s.slot, load: null }));
}
