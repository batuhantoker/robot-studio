/** Goods on a wooden pallet, stacked in layers by a pattern; parcels stand in columns. */
import { rng, uniform } from '../../../math/random/rng';
import { out, turned, upon } from '../../frames';
import { type Good, type GoodId, type Like, typeOf } from '../../goods';
import { isAs, looseOf } from '../../loose/all';
import { SLIP } from '../../run/lay';
import type { Pose } from '../../types';
import { EACH, columnsOf, columnsOn, heaped, isHeaped } from './columns';
import { type Deck, PALLET, rests } from './deck';
import { patternOf } from './patterns';

/** They stand in columns, as they aren't all as high. */
const isHeap = (what: GoodId): boolean => !!looseOf(what)?.varies;

/** In this layer of cartons, which have some room between them, one lies askew, pulled out a little. */
const ASKEW = { layer: 2, by: 0.009, turn: 0.045 };

function laidOut({ at, high, look, fore = 0, back }: Deck, what: GoodId): Pose[] {
  const { layers: all, once, by, turn } = patternOf(what), layers = back === undefined ? all : [all[0].filter(([u]) => u + fore > back)], h = typeOf(what).size[2], n = once ? 1 : Math.max(0, Math.floor((high - PALLET.high) / h + 1e-6)), next = rng(101 * look + 7);
  return Array.from({ length: n }, (_, i) => {
    const layer = layers[i % layers.length], odd = isAs(what, 'carton') && i === ASKEW.layer ? Math.floor(next() * layer.length) : -1;
    return layer.map(([u, v, yaw], k) => {
      const off = k === odd ? Math.sign(v) * ASKEW.by : uniform(next, -by, by), askew = k === odd ? (next() < 0.5 ? -1 : 1) * ASKEW.turn : uniform(next, -turn, turn);
      return out(at, upon(PALLET.high + i * h, u + fore + uniform(next, -by, by), v + off, yaw + askew + (next() < 0.5 ? Math.PI : 0)));
    }).sort((a, b) => Math.round((a.x - b.x) * 10));
  }).flat();
}

const kept = new WeakMap<Deck, Partial<Record<GoodId, readonly Pose[]>>>();

/** Where goods of a kind lie on it, layer by layer from below, in each what is furthest from the front first. */
function placesOn(deck: Deck, what: GoodId): readonly Pose[] {
  const all = kept.get(deck) ?? {};
  kept.set(deck, all);
  return (all[what] ??= looseOf(what) && !isHeap(what) ? laidOut(deck, what) : []);
}

/** Where one like this goes on it, the best place first, with what lies there now. */
export const nestsOn = (deck: Deck, good: Good, on: readonly Good[] = []): readonly Pose[] => (isHeap(good.what) ? columnsOn(deck, good, on) : placesOn(deck, good.what));

const inFirst = (deck: Deck, what: GoodId): number => placesOn(deck, what).filter((p) => p.z < PALLET.high + 0.01).length;

/** What is let go this near to a place in the pattern is meant to be there (m, rad). */
const NEAR = { by: 0.025, turn: 0.15 };

/** The pose in the pattern, seen from the same end, that `at` comes near to; else as it is. */
function inPattern(places: readonly Pose[], at: Pose): Pose {
  const off = (p: Pose) => turned(at.yaw - p.yaw), half = (p: Pose) => (Math.abs(off(p)) > Math.PI / 2 ? Math.PI : 0);
  const near = places.find((p) => Math.abs(p.z - at.z) < SLIP.by && Math.hypot(p.x - at.x, p.y - at.y) < NEAR.by && Math.abs(turned(off(p) - half(p))) < NEAR.turn);
  return near ? { ...near, yaw: turned(near.yaw + half(near)) } : at;
}

/** Where a good lies that is let go at `at`. People fill a layer before they begin the next; a robot stacks as it is told, and parcels stand on whatever is under them. */
export function lays(deck: Deck, on: readonly Good[], good: Good, at: Pose): Pose | null {
  const others = on.filter((o) => o.id !== good.id), isParcel = isHeap(good.what), places = isParcel ? columnsOf(deck).map((p) => ({ ...p, z: at.z })) : placesOn(deck, good.what);
  const pose = rests(deck, others, good, inPattern(places, at));
  if (!pose || good.by || isParcel) return pose;
  const lower = others.filter((o) => Math.abs(o.at.z + o.size[2] - pose.z) < 5e-3), [one] = lower;
  if (!one || lower.length >= inFirst(deck, one.what)) return pose;
  return places.some((p) => p.z < pose.z - 0.01 && p.z > pose.z - 1.5 * good.size[2] && rests(deck, others, good, p)) ? null : pose;
}

/** So many layers of one kind of goods, from below. */
export function stacked(deck: Deck, what: GoodId, layers: number): { what: GoodId; at: Pose; like?: Like }[] {
  if (isHeap(what)) return heaped(deck, what, layers * EACH);
  const top = PALLET.high + layers * typeOf(what).size[2] - 0.01;
  return placesOn(deck, what).filter((p) => p.z < top).map((at) => ({ what, at: { ...at } }));
}

/** Nothing more of the kind that lies there fits on it. */
export const isFull = (deck: Deck, on: readonly Good[]): boolean => on.length > 0 && (isHeap(on[0].what) ? isHeaped(deck, on) : on.length >= placesOn(deck, on[0].what).length);
