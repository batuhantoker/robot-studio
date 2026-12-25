/** A pallet that is stacked and unstacked layer by layer. */
import type { Good } from '../goods';
import type { Kind } from '../kind';
import type { Now } from '../run/behaviour';
import { type Count, count, noGoods, sayCount } from './parts/amount';
import { type Deck, HIGH, PALLET, deckOf, isFull, isOnTop, lays, placesOn, stacked } from './parts/stack';

export interface PalletSet extends Record<string, number | string> {
  load: 'carton' | 'tote' | 'none';
  cartons: number;
  totes: number;
  look: number;
}

const LOOKS = 8;
/** Its long side is its front. */
const DECKS = Array.from({ length: LOOKS }, (_, i): Deck => ({ at: { x: 0, y: 0, yaw: Math.PI / 2 }, high: HIGH, look: i + 1 }));
const deckIn = ({ look }: PalletSet): Deck => DECKS[look - 1];
const LAYERS = { type: 'number', label: 'Layers', hint: 'More can go on top, up to 1.65 m', min: 1, step: 1, unit: '' } as const;
/** From its edge to where someone stands, and how far to the side of the middle (m). */
const AWAY = 0.35, ASIDE = 0.26;

const counts = (now: Now<PalletSet, Count>, laid?: Good): void => count(now.m, now.goods(), laid, () => isFull(deckIn(now.it.set), now.goods()));

export const pallet: Kind<PalletSet, Count> = {
  id: 'pallet',
  group: 'storage',
  label: 'Pallet',
  hint: 'Cartons or totes in a stack, or empty',
  fields: {
    load: { type: 'choice', label: 'Loaded with', options: [['carton', 'Cartons'], ['tote', 'Totes'], ['none', 'Nothing']], start: 'carton' },
    cartons: { ...LAYERS, max: 5, start: 3, when: ['load', 'carton'] },
    totes: { ...LAYERS, max: 6, start: 4, when: ['load', 'tote'] },
    look: { type: 'number', label: 'Looks', min: 1, max: LOOKS, step: 1, start: 1, unit: '' },
  },
  solids: ({ set }) => [deckOf(deckIn(set))],
  // Along its long sides, where all of it can be reached; then at its ends.
  stands: () => [
    ...[1, -1].flatMap((s) => [1, -1].map((e) => ({ x: s * (PALLET.wide / 2 + AWAY), y: e * ASIDE, yaw: s > 0 ? Math.PI : 0 }))),
    ...[1, -1].map((s) => ({ x: 0, y: s * (PALLET.long / 2 + AWAY), yaw: (-s * Math.PI) / 2 })),
  ],
  nests: ({ set }, { what }) => [...placesOn(deckIn(set), what)],
  stock: ({ set }) => (set.load === 'none' ? [] : stacked(deckIn(set), set.load, set.load === 'tote' ? set.totes : set.cartons)),
  runs: {
    start: noGoods,
    step: counts,
    laid: counts,
    lay: (now, good, at) => lays(deckIn(now.it.set), now.goods(), good, at),
    frees: (now, good) => isOnTop(now.goods(), good),
    says: sayCount,
  },
};
