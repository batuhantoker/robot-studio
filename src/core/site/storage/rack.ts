/** A pallet rack: full pallets on several levels, and one on the floor that goods are taken from. */
import { endsOf, upon } from '../frames';
import type { Good } from '../goods';
import type { Kind, Solid } from '../kind';
import type { Now } from '../run/behaviour';
import { type Count, count, noGoods, sayCount } from './parts/amount';
import { type Deck, HIGH, PALLET, deckOf, isOnTop } from './parts/deck';
import { LOADS, RACK, type RackSet, bayOf, heightOf, highOf, slotsOf } from './parts/loads';
import { lays, nestsOn, stacked } from './parts/stack';

/** Where someone stands, and how far back on the pallet they reach; goods stand a little to the front of it for that (m). */
const STANDS = 0.851, BACK = -0.267, FORE = 0.035;
/** From the top layer to the beam: one is lifted out over another (m). */
const OVER = 0.325;

interface Rack {
  solids: Solid[];
  /** The pallet that goods are taken from, if there is one. */
  deck: Deck | null;
}

const kept = new WeakMap<RackSet, Rack>();

/** What is on the floor from one place to another, as one block as high as the highest of it. */
function floor(set: RackSet, from: number, to: number): Solid[] {
  const some = slotsOf(set).filter((s) => !s.level && !s.open && s.load && s.y > from && s.y < to), ys = some.map((s) => s.y);
  if (!some.length) return [];
  const [a, b] = [Math.min(...ys) - PALLET.wide / 2, Math.max(...ys) + PALLET.wide / 2];
  return [{ part: 'pallets', shape: 'box', at: upon(0, 0, (a + b) / 2), size: [PALLET.long, b - a, Math.max(...some.map((s) => heightOf(s.load!)))] }];
}

function build(set: RackSet): Rack {
  const { bays, levels, gap, look } = set, bay = bayOf(set), wide = bays * bay, slots = slotsOf(set), open = slots.find((s) => s.open && s.load);
  const deck = open ? { at: { x: 0, y: open.y, yaw: 0 }, high: Math.min(HIGH, gap - RACK.beam - OVER), look, fore: FORE, back: BACK } : null;
  // The upright at each end is half its own and half of the rack that is put there next.
  const frames = Array.from({ length: bays + 1 }, (_, i): Solid => {
    const half = i === 0 ? 1 : i === bays ? -1 : 0;
    return { part: 'upright', shape: 'box', at: upon(0, 0, -wide / 2 + i * bay + (half * RACK.post) / 4), size: [RACK.depth, RACK.post / (half ? 2 : 1), highOf(set)] };
  });
  const beams = Array.from({ length: levels - 1 }, (_, i): Solid => {
    const on = slots.filter((s) => s.level === i + 1 && s.load), z = (i + 1) * gap - RACK.beam;
    return { part: on.length ? 'pallets' : 'beam', shape: 'box', at: upon(z), size: [on.length ? PALLET.long : RACK.depth, wide, RACK.beam + Math.max(0, ...on.map((s) => heightOf(s.load!)))] };
  });
  const ends = open ? [[-Infinity, open.y], [open.y, Infinity]] : [[-Infinity, Infinity]];
  return { deck, solids: [...frames, ...beams, ...ends.flatMap(([a, b]) => floor(set, a, b)), ...(deck ? [deckOf(deck)] : [])] };
}

function rackOf(set: RackSet): Rack {
  if (!kept.has(set)) kept.set(set, build(set));
  return kept.get(set)!;
}

const layersIn = (deck: Deck): number => Math.min(3, Math.floor((deck.high - PALLET.high) / LOADS.carton.high + 1e-6));
const counts = (now: Now<RackSet, Count>, laid?: Good): void => count(now.m, now.goods(), laid);

export const rack: Kind<RackSet, Count> = {
  id: 'rack',
  group: 'storage',
  label: 'Pallet rack',
  hint: 'Whole pallets on several levels',
  fields: {
    bays: { type: 'number', label: 'Bays', min: 1, max: 6, step: 1, start: 2, unit: '' },
    levels: { type: 'number', label: 'Levels', hint: 'With the one on the floor', min: 2, max: 5, step: 1, start: 3, unit: '' },
    gap: { type: 'number', label: 'Level height', min: 0.9, max: 2.5, step: 0.05, start: 1.5, unit: 'm' },
    wide: { type: 'number', label: 'Pallets a bay', min: 2, max: 4, step: 1, start: 3, unit: '' },
    filled: { type: 'number', label: 'Filled', min: 0, max: 100, step: 5, start: 80, unit: '%' },
    look: { type: 'number', label: 'Looks', min: 1, max: 8, step: 1, start: 1, unit: '' },
  },
  solids: ({ set }) => rackOf(set).solids,
  grips: ({ set }) => endsOf(set.bays * bayOf(set)).map(({ x, yaw }, i) => ({ field: 'bays', per: 1 / bayOf(set), at: { x: 0, y: x, yaw: yaw + Math.PI / 2 }, across: 1 - i })),
  stands: ({ set }) => { const y = slotsOf(set).find((s) => s.open)!.y; return [0.2, -0.2].map((off) => ({ x: STANDS, y: y + off, yaw: Math.PI })); },
  nests: ({ set }, good, on) => { const { deck } = rackOf(set); return deck ? [...nestsOn(deck, good, on)] : []; },
  stock: ({ set }) => { const { deck } = rackOf(set); return deck ? stacked(deck, 'carton', layersIn(deck)) : []; },
  runs: {
    start: noGoods,
    step: counts,
    laid: counts,
    lay(now, good, at) { const { deck } = rackOf(now.it.set); return deck && lays(deck, now.goods(), good, at); },
    frees: (now, good) => isOnTop(now.goods(), good),
    says: (m, { set: { bays } }) => ({ ...sayCount(m), text: `${bays} ${bays > 1 ? 'bays' : 'bay'}, ${m.on ? `${m.text} to take` : 'nothing to take'}` }),
  },
};
