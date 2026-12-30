/** A place with a pallet that is stacked and unstacked layer by layer, and that a truck changes for another once it is done with. */
import { turned } from '../frames';
import { type Good, type GoodId, inStore } from '../goods';
import type { Kind, Made } from '../kind';
import { goodsField } from '../loose/field';
import { isOwn } from '../products/own/id';
import type { Now } from '../run/behaviour';
import { isComing, isLeft } from '../trucks/served';
import { type Count, count, noGoods, sayCount } from './parts/amount';
import { type Deck, HIGH, PALLET, deckOf, isOnTop } from './parts/deck';
import { isFull, lays, nestsOn, stacked } from './parts/stack';

export interface PalletSet extends Record<string, number | string | boolean> {
  load: GoodId;
  cartons: number;
  totes: number;
  parcels: number;
  layers: number;
  filled: number;
  high: number;
  look: number;
}

export interface PalletMemory extends Count {
  /** Off while a truck has taken it away and hasn't brought the next one. */
  there: boolean;
  /** Seconds since it was done with: a full one that began empty, or an empty one that began full. It goes on until the next one is there. */
  done: number;
  /** It is done with, and nobody sees to it. */
  left: boolean;
}
type Me = Now<PalletSet, PalletMemory>;

const LOOKS = 8;
const decks = new Map<string, Deck>();
/** Its long side is its front: which way its boards run. */
export const BOARDS = Math.PI / 2;

/** The same one for the same settings, as its places are worked out once. */
function deckIn({ look, high }: PalletSet): Deck {
  const key = `${look} ${high}`, deck = decks.get(key) ?? { at: { x: 0, y: 0, yaw: BOARDS }, high, look };
  decks.set(key, deck);
  return deck;
}

const LAYERS = { type: 'number', label: 'Layers', hint: 'More can go on top, up to 1.65 m', min: 1, step: 1, unit: '' } as const;
/** From its edge to where someone stands, and how far to the side of the middle (m). */
const AWAY = 0.35, ASIDE = 0.26;
/** Nearer than this it is meant to be the same place (m). */
const NEAR = 1e-6;

const layersOf = ({ load, cartons, totes, parcels, layers }: PalletSet): number => ({ carton: cartons, tote: totes, parcel: parcels })[load] ?? layers;
const stock = ({ set }: Made<PalletSet>) => (set.load === 'none' ? [] : stacked(deckIn(set), set.load, layersOf(set)));
const counts = (now: Me, laid?: Good): void => count(now.m, now.goods(), laid, () => isFull(deckIn(now.it.set), now.goods()));

/** One has been brought. What lies as it always does there does so to the last digit: who plans for one plans for all. */
function comes(now: Me): void {
  [now.m.there, now.m.done] = [true, 0];
  const places = stock(now.it).map(({ at }) => at);
  for (const good of now.goods()) good.at = { ...(places.find((p) => Math.hypot(p.x - good.at.x, p.y - good.at.y, p.z - good.at.z) < NEAR && Math.abs(turned(p.yaw - good.at.yaw)) < NEAR) ?? good.at) };
}

/** One as it began stands there again. */
function renew(now: Me): void {
  [now.m.there, now.m.done] = [true, 0];
  for (const { what, at, like } of stock(now.it)) counts(now, inStore(now.make(what, at, like)));
}

export const pallet: Kind<PalletSet, PalletMemory> = {
  id: 'pallet',
  group: 'storage',
  label: 'Pallet',
  hint: 'Cartons, totes or parcels in a stack, or empty',
  fields: {
    load: goodsField('load', { label: 'Loaded with', options: [['carton', 'Cartons'], ['tote', 'Totes'], ['parcel', 'Parcels'], ['none', 'Nothing']], start: 'carton' }),
    cartons: { ...LAYERS, max: 5, start: 3, when: ['load', 'carton'] },
    totes: { ...LAYERS, max: 6, start: 4, when: ['load', 'tote'] },
    parcels: { ...LAYERS, max: 7, start: 5, when: ['load', 'parcel'] },
    layers: { ...LAYERS, hint: 'As many as fit below 1.65 m', max: 30, start: 4, when: ({ load }) => isOwn(String(load)) },
    filled: { type: 'number', label: 'Filled at the start', hint: 'The next ones come full', min: 5, max: 100, step: 5, start: 100, unit: '%', when: ({ load }) => load !== 'none' },
    high: { type: 'number', label: 'Stacked up to', min: 0.4, max: HIGH, step: 0.05, start: HIGH, unit: 'm', when: ['load', 'none'] },
    look: { type: 'number', label: 'Looks', min: 1, max: LOOKS, step: 1, start: 1, unit: '' },
  },
  solids: ({ set }) => [deckOf(deckIn(set))],
  // Along its long sides, where all of it can be reached; then at its ends.
  stands: () => [
    ...[1, -1].flatMap((s) => [1, -1].map((e) => ({ x: s * (PALLET.wide / 2 + AWAY), y: e * ASIDE, yaw: s > 0 ? Math.PI : 0 }))),
    ...[1, -1].map((s) => ({ x: 0, y: s * (PALLET.long / 2 + AWAY), yaw: (-s * Math.PI) / 2 })),
  ],
  nests: ({ set }, good, on) => [...nestsOn(deckIn(set), good, on)],
  takesOut: ({ set }) => set.load === 'none',
  fills: (set) => ({ layers: layersOf(set) }),
  stock,
  first(it) {
    const all = stock(it);
    return all.slice(0, Math.ceil((all.length * it.set.filled) / 100));
  },
  runs: {
    start: () => ({ ...noGoods(), there: true, done: 0, left: false }),
    step(now) {
      const { m, dt, it: { set } } = now;
      // Whoever has taken it away won't bring another one.
      if (!m.there && !isComing(now.around, now.id)) renew(now);
      counts(now);
      const isDone = !m.there || (set.load === 'none' ? m.full : !m.on);
      m.done = isDone ? m.done + dt : 0;
      m.left = isDone && isLeft(now.around.layout, now.id, set.load !== 'none');
    },
    laid: counts,
    lay: (now, good, at) => (now.m.there ? lays(deckIn(now.it.set), now.goods(), good, at) : null),
    frees: (now, good) => isOnTop(now.goods(), good),
    says: (m, { set }) => {
      if (m.left) return { state: 'blocked', text: set.load === 'none' ? 'Full, and nobody fetches it' : 'Empty, and nobody brings the next one', wrong: true };
      return m.there ? sayCount(m) : { state: 'waits', text: 'Waits for the next pallet' };
    },
    told(now, order) {
      if (order === 'goes') now.m.there = false;
      if (order === 'comes') comes(now);
    },
  },
};
