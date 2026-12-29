/** Goods in layers on a wooden pallet: the pattern they lie in, what carries them, and which of them can be taken. */
import { rng, uniform } from '../../../math/random/rng';
import { out, turned, upon } from '../../frames';
import { GOODS, type Good, type GoodId, type LooseId, isLoose, typeOf } from '../../goods';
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

/** A place in a layer: along the pallet, across it, and turned. */
type Place = readonly [u: number, v: number, yaw: number];

/** So many along and across, that far apart. */
const block = (nu: number, nv: number, du: number, dv: number, yaw = 0, off = 0): Place[] =>
  Array.from({ length: nu * nv }, (_, i) => [((i % nu) - (nu - 1) / 2) * du, (Math.floor(i / nu) - (nv - 1) / 2) * dv + off, yaw] as const);

interface Pattern {
  /** The layers from below, over and over; small parts lie in one only. */
  layers: readonly (readonly Place[])[];
  once?: true;
  /** How far off their place they lie, for some disorder (m, rad). */
  by: number;
  turn: number;
}

/** Each with a gap of a few millimetres to the next. Small boxes lie across those below, so that the stack holds together. */
const PATTERNS: Record<LooseId, Pattern> = {
  carton: { layers: [block(2, 2, 0.52, 0.412)], by: 0.003, turn: 0.008 },
  tote: { layers: [block(2, 2, 0.603, 0.403)], by: 0.001, turn: 0 },
  box: { layers: [block(4, 4, 0.303, 0.203), [...block(6, 2, 0.203, 0.303, Math.PI / 2, -0.1015), ...block(4, 1, 0.303, 0, 0, 0.3045)]], by: 0.001, turn: 0 },
  blank: { layers: [block(7, 5, 0.165, 0.15)], once: true, by: 0.004, turn: 0.04 },
  bar: { layers: [block(10, 7, 0.115, 0.11)], once: true, by: 0.004, turn: 1 },
};

/** In this layer of cartons one lies askew, pulled out a little. */
const ASKEW = { layer: 2, by: 0.009, turn: 0.045 };

function laidOut({ at, high, look, fore = 0, back }: Deck, what: LooseId): Pose[] {
  const { layers: all, once, by, turn } = PATTERNS[what], layers = back === undefined ? all : [all[0].filter(([u]) => u + fore > back)], h = GOODS[what].size[2], n = once ? 1 : Math.max(0, Math.floor((high - PALLET.high) / h + 1e-6)), next = rng(101 * look + 7);
  return Array.from({ length: n }, (_, i) => {
    const layer = layers[i % layers.length], odd = what === 'carton' && i === ASKEW.layer ? Math.floor(next() * layer.length) : -1;
    return layer.map(([u, v, yaw], k) => {
      const off = k === odd ? Math.sign(v) * ASKEW.by : uniform(next, -by, by), askew = k === odd ? (next() < 0.5 ? -1 : 1) * ASKEW.turn : uniform(next, -turn, turn);
      return out(at, upon(PALLET.high + i * h, u + fore + uniform(next, -by, by), v + off, yaw + askew + (next() < 0.5 ? Math.PI : 0)));
    }).sort((a, b) => Math.round((a.x - b.x) * 10));
  }).flat();
}

const kept = new WeakMap<Deck, Partial<Record<GoodId, readonly Pose[]>>>();

/** Where goods of a kind lie on it, layer by layer from below, in each what is furthest from the front first. */
export function placesOn(deck: Deck, what: GoodId): readonly Pose[] {
  const all = kept.get(deck) ?? {};
  kept.set(deck, all);
  return (all[what] ??= isLoose(what) ? laidOut(deck, what) : []);
}

const inFirst = (deck: Deck, what: GoodId): number => placesOn(deck, what).filter((p) => p.z < PALLET.high + 0.01).length;

/** The pallet as the solid that carries them. */
export const deckOf = ({ at }: Deck): Solid => ({ part: 'pallet', shape: 'box', at: { ...at, z: 0 }, size: [PALLET.long, PALLET.wide, PALLET.high], top: true });

/** What is let go this near to a place in the pattern is meant to be there (m, rad). */
const NEAR = { by: 0.025, turn: 0.15 };
/** Goods that are this near to each other touch, and this much of a base must lie on something (m, share). */
const TOUCH = 1e-3, CARRIED = 0.7;
const PARTS = [-0.4, -0.2, 0, 0.2, 0.4];

/** The pose in the pattern, seen from the same end, that `at` comes near to; else as it is. */
function inPattern(places: readonly Pose[], at: Pose): Pose {
  const off = (p: Pose) => turned(at.yaw - p.yaw), half = (p: Pose) => (Math.abs(off(p)) > Math.PI / 2 ? Math.PI : 0);
  const near = places.find((p) => Math.abs(p.z - at.z) < SLIP.by && Math.hypot(p.x - at.x, p.y - at.y) < NEAR.by && Math.abs(turned(off(p) - half(p))) < NEAR.turn);
  return near ? { ...near, yaw: turned(near.yaw + half(near)) } : at;
}

/** How a good comes to lie that is let go at `at`: on what is right under it, if that carries it and nothing is in its way. */
function rests(deck: Deck, on: readonly Good[], good: Good, at: Pose): Pose | null {
  // A good that is further off than both are long and wide is none of its business: that spares most of a full pallet.
  const others = on.filter(({ at: { x, y }, size }) => 4 * ((x - at.x) ** 2 + (y - at.y) ** 2) < (size[0] + size[1] + good.size[0] + good.size[1]) ** 2);
  const [l, w, h] = good.size, column: Solid = { ...boxOf(good, { ...at, z: 0 }), size: [l, w, 100] };
  const below = [deckOf(deck), ...others.map((o) => boxOf(o, o.at))].filter((s) => topOf(s) <= at.z + SLIP.by && overlap(s, column) > TOUCH), z = Math.max(...below.map(topOf));
  if (!below.length || at.z - z > h / 2 || z + h > deck.high + TOUCH || others.some((o) => overlap(boxOf(o, o.at), boxOf(good, { ...at, z: z + 1e-4 })) > TOUCH)) return null;
  const under = below.filter((s) => z - topOf(s) < 5e-3), points = PARTS.flatMap((u) => PARTS.map((v) => out(at, { x: u * l, y: v * w, yaw: 0 })));
  return points.filter((p) => under.some((s) => covers(s, p.x, p.y))).length >= CARRIED * points.length ? { x: at.x, y: at.y, z, yaw: at.yaw } : null;
}

/** Where a good lies that is let go at `at`. People fill a layer before they begin the next; a robot stacks as it is told. */
export function lays(deck: Deck, on: readonly Good[], good: Good, at: Pose): Pose | null {
  const others = on.filter((o) => o.id !== good.id), places = placesOn(deck, good.what), pose = rests(deck, others, good, inPattern(places, at));
  if (!pose || good.by) return pose;
  const lower = others.filter((o) => Math.abs(o.at.z + o.size[2] - pose.z) < 5e-3), [one] = lower;
  if (!one || lower.length >= inFirst(deck, one.what)) return pose;
  return places.some((p) => p.z < pose.z - 0.01 && p.z > pose.z - 1.5 * good.size[2] && rests(deck, others, good, p)) ? null : pose;
}

/** Whether it is in the top layer: what is below is only free when nothing lies on it. */
export const isOnTop = (on: readonly Good[], { at, size }: Good): boolean => !on.some((o) => o.at.z > at.z + size[2] - 0.01);

/** So many layers of one kind of goods, from below. */
export function stacked(deck: Deck, what: GoodId, layers: number): { what: GoodId; at: Pose }[] {
  const top = PALLET.high + layers * typeOf(what).size[2] - 0.01;
  return placesOn(deck, what).filter((p) => p.z < top).map((at) => ({ what, at: { ...at } }));
}

/** Nothing more of the kind that lies there fits on it. */
export const isFull = (deck: Deck, on: readonly Good[]): boolean => on.length > 0 && on.length >= placesOn(deck, on[0].what).length;
