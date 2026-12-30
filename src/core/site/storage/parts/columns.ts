/** Parcels on a pallet. They aren't all as high, so they stand in columns, and the next one goes on the lowest of them. */
import { rng } from '../../../math/random/rng';
import { out, upon } from '../../frames';
import { type Good, type GoodId, type Like, newGood } from '../../goods';
import type { Solid } from '../../kind';
import { TALLEST, sized } from '../../parcels/sizes';
import { boxOf } from '../../run/lay';
import { overlap } from '../../solids';
import type { Pose } from '../../types';
import { type Deck, PALLET, TOUCH } from './deck';

/** Four along the pallet and two across, each with its length across and its label to the outside (m). */
const COLUMNS = [-1.5, -0.5, 0.5, 1.5].flatMap((u) => [-0.5, 0.5].map((v) => ({ u: u * 0.302, v: v * 0.402, yaw: Math.sign(v) * (Math.PI / 2) })));
export const EACH = COLUMNS.length;

const feet = new WeakMap<Deck, readonly Pose[]>();

/** Where its columns stand, what is furthest from the front first. */
export function columnsOf(deck: Deck): readonly Pose[] {
  const { at, fore = 0, back = -Infinity } = deck;
  const all = feet.get(deck) ?? COLUMNS.filter(({ u }) => u + fore > back).map(({ u, v, yaw }) => out(at, upon(PALLET.high, u + fore, v, yaw))).sort((a, b) => Math.round((a.x - b.x) * 10));
  feet.set(deck, all);
  return all;
}

/** Where one of that size could go now, the lowest place first. */
export function columnsOn(deck: Deck, { size: [l, w, h] }: Pick<Good, 'size'>, on: readonly Good[]): Pose[] {
  const all = columnsOf(deck).map((at): Pose => {
    const column: Solid = { part: 'column', shape: 'box', at: { ...at, z: 0 }, size: [l, w, 100] };
    return { ...at, z: Math.max(at.z, ...on.filter((o) => overlap(boxOf(o, o.at), column) > TOUCH).map((o) => o.at.z + o.size[2])) };
  });
  return all.filter((p) => p.z + h <= deck.high + TOUCH).sort((a, b) => Math.round((a.z - b.z) * 100));
}

const kept = new WeakMap<Deck, Map<string, readonly Good[]>>();

function heap(deck: Deck, what: GoodId, n: number): Good[] {
  const next = rng(7919 * deck.look), on: Good[] = [];
  for (let i = 0; i < n; i++) {
    const good = sized(newGood(what, `${i}`), next()), [at] = columnsOn(deck, good, on);
    if (at) on.push(Object.assign(good, { at }));
  }
  return on;
}

/** So many of them stacked like that, the lowest first. */
export function heaped(deck: Deck, what: GoodId, n: number): { what: GoodId; at: Pose; like: Like }[] {
  const all = kept.get(deck) ?? new Map<string, readonly Good[]>(), key = `${what} ${n}`;
  kept.set(deck, all);
  if (!all.has(key)) all.set(key, heap(deck, what, n));
  return all.get(key)!.map(({ at, size, mass }) => ({ what, at: { ...at }, like: { size: [...size], mass } }));
}

/** The highest wouldn't fit on it any more. */
export const isHeaped = (deck: Deck, on: readonly Good[]): boolean => !columnsOn(deck, { size: [0.4, 0.3, TALLEST] }, on).length;
