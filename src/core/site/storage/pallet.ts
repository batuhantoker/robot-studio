/** A pallet that is stacked and unstacked layer by layer. */
import type { Good } from '../goods';
import type { Kind, Made } from '../kind';
import type { Now } from '../run/behaviour';
import { type Count, count, noGoods, sayCount } from './parts/amount';
import { type Deck, HIGH, PALLET, deckOf, isFull, isOnTop, lays, placesOn, stacked } from './parts/stack';
import { type Swap, isSwapping, noSwap, swaps } from './parts/swap';

export interface PalletSet extends Record<string, number | string | boolean> {
  load: 'carton' | 'tote' | 'none';
  cartons: number;
  totes: number;
  high: number;
  swap: boolean;
  look: number;
}
type Memory = Count & Swap;

const LOOKS = 8;
const decks = new Map<string, Deck>();

/** Its long side is its front. The same one for the same settings, as its places are worked out once. */
function deckIn({ look, high }: PalletSet): Deck {
  const key = `${look} ${high}`, deck = decks.get(key) ?? { at: { x: 0, y: 0, yaw: Math.PI / 2 }, high, look };
  decks.set(key, deck);
  return deck;
}

const LAYERS = { type: 'number', label: 'Layers', hint: 'More can go on top, up to 1.65 m', min: 1, step: 1, unit: '' } as const;
/** From its edge to where someone stands, and how far to the side of the middle (m). */
const AWAY = 0.35, ASIDE = 0.26;

const stock = ({ set }: Made<PalletSet>) => (set.load === 'none' ? [] : stacked(deckIn(set), set.load, set.load === 'tote' ? set.totes : set.cartons));
const counts = (now: Now<PalletSet, Memory>, laid?: Good): void => count(now.m, now.goods(), laid, () => isFull(deckIn(now.it.set), now.goods()));

export const pallet: Kind<PalletSet, Memory> = {
  id: 'pallet',
  group: 'storage',
  label: 'Pallet',
  hint: 'Cartons or totes in a stack, or empty',
  fields: {
    load: { type: 'choice', label: 'Loaded with', options: [['carton', 'Cartons'], ['tote', 'Totes'], ['none', 'Nothing']], start: 'carton' },
    cartons: { ...LAYERS, max: 5, start: 3, when: ['load', 'carton'] },
    totes: { ...LAYERS, max: 6, start: 4, when: ['load', 'tote'] },
    high: { type: 'number', label: 'Stacked up to', min: 0.4, max: HIGH, step: 0.05, start: HIGH, unit: 'm', when: ['load', 'none'] },
    swap: { type: 'switch', label: 'Swapped when done', hint: 'A full one for an empty one, an emptied one for the next', start: false },
    look: { type: 'number', label: 'Looks', min: 1, max: LOOKS, step: 1, start: 1, unit: '' },
  },
  solids: ({ set }) => [deckOf(deckIn(set))],
  // Along its long sides, where all of it can be reached; then at its ends.
  stands: () => [
    ...[1, -1].flatMap((s) => [1, -1].map((e) => ({ x: s * (PALLET.wide / 2 + AWAY), y: e * ASIDE, yaw: s > 0 ? Math.PI : 0 }))),
    ...[1, -1].map((s) => ({ x: 0, y: s * (PALLET.long / 2 + AWAY), yaw: (-s * Math.PI) / 2 })),
  ],
  nests: ({ set }, { what }) => [...placesOn(deckIn(set), what)],
  takesOut: ({ set }) => set.swap && set.load === 'none',
  stock,
  runs: {
    start: () => ({ ...noGoods(), ...noSwap() }),
    step(now) {
      const { it } = now, goods = now.goods();
      if (it.set.swap) swaps(now, it.set.load === 'none' ? isFull(deckIn(it.set), goods) : !goods.length, stock(it));
      counts(now);
    },
    laid: counts,
    lay: (now, good, at) => (isSwapping(now) ? null : lays(deckIn(now.it.set), now.goods(), good, at)),
    frees: (now, good) => !isSwapping(now) && isOnTop(now.goods(), good),
    says: sayCount,
  },
};
