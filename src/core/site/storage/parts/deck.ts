/** A wooden pallet that goods stand on: how they come to rest there, and which of them can be taken. */
import { out } from '../../frames';
import type { Good } from '../../goods';
import type { Solid } from '../../kind';
import { SLIP, boxOf } from '../../run/lay';
import { covers, overlap, topOf } from '../../solids';
import type { Pose, Spot } from '../../types';

/** A Euro pallet (m): `long` is along its boards. */
export const PALLET = { long: 1.2, wide: 0.8, high: 0.144 };
/** Nothing on a pallet is higher over the floor (m). */
export const HIGH = 1.65;

/** A pallet that goods are stacked on. */
export interface Deck {
  /** Its middle, with its length along x. */
  at: Spot;
  high: number;
  /** Which fixed sequence of small differences it has. */
  look: number;
  /** How far the stack stands from the middle, along the pallet (m). */
  fore?: number;
  /** Worked at from its front end only: nothing lies further back than this, so layers can't hold each other together (m). */
  back?: number;
}

/** The pallet as the solid that carries them. */
export const deckOf = ({ at }: Deck): Solid => ({ part: 'pallet', shape: 'box', at: { ...at, z: 0 }, size: [PALLET.long, PALLET.wide, PALLET.high], top: true });

/** Goods that are this near to each other touch, and this much of a base must lie on something (m, share). */
export const TOUCH = 1e-3;
const CARRIED = 0.7;
const PARTS = [-0.4, -0.2, 0, 0.2, 0.4];

/** How a good comes to lie that is let go at `at`: on what is right under it, if that carries it and nothing is in its way. */
export function rests(deck: Deck, on: readonly Good[], good: Good, at: Pose): Pose | null {
  // A good that is further off than both are long and wide is none of its business: that spares most of a full pallet.
  const others = on.filter(({ at: { x, y }, size }) => 4 * ((x - at.x) ** 2 + (y - at.y) ** 2) < (size[0] + size[1] + good.size[0] + good.size[1]) ** 2);
  const [l, w, h] = good.size, column: Solid = { ...boxOf(good, { ...at, z: 0 }), size: [l, w, 100] };
  const below = [deckOf(deck), ...others.map((o) => boxOf(o, o.at))].filter((s) => topOf(s) <= at.z + SLIP.by && overlap(s, column) > TOUCH), z = Math.max(...below.map(topOf));
  if (!below.length || at.z - z > h / 2 || z + h > deck.high + TOUCH || others.some((o) => overlap(boxOf(o, o.at), boxOf(good, { ...at, z: z + 1e-4 })) > TOUCH)) return null;
  const under = below.filter((s) => z - topOf(s) < 5e-3), points = PARTS.flatMap((u) => PARTS.map((v) => out(at, { x: u * l, y: v * w, yaw: 0 })));
  return points.filter((p) => under.some((s) => covers(s, p.x, p.y))).length >= CARRIED * points.length ? { x: at.x, y: at.y, z, yaw: at.yaw } : null;
}

/** Whether it is in the top layer: what is below is only free when nothing lies on it. */
export const isOnTop = (on: readonly Good[], { at, size }: Good): boolean => !on.some((o) => o.at.z > at.z + size[2] - 0.01);
