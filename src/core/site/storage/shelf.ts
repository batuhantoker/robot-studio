/** Shelving: bins on boards and goods on those at hand height; or lanes that goods slide forward in. */
import { rng } from '../../math/random/rng';
import { endsOf, into, upon } from '../frames';
import { type Good, type GoodId, typeOf } from '../goods';
import type { Kind, Made, Solid } from '../kind';
import { goodsField } from '../loose/field';
import { isNarrow } from '../loose/taken';
import { boxRound } from '../people/hands/lean';
import type { Now } from '../run/behaviour';
import { layFlat } from '../run/lay';
import type { Pose } from '../types';
import { type Count, count, noGoods, sayCount } from './parts/amount';
import { FLOW, filledLanes, inOne, isFirst, lanesOf, laneSolids, layIn, slide, waysIn } from './parts/flow';
import { rowsOn } from './parts/rows';

export interface ShelfSet extends Record<string, number | string> {
  type: 'boards' | 'flow';
  bays: number;
  depth: number;
  levels: number;
  /** What is on the boards, and what is in the lanes. */
  load: GoodId;
  boxes: GoodId;
  filled: number;
  look: number;
}

/** A bay from post to post, a post, how thick a board is, and where the first and the next ones are (m). */
export const SHELF = { bay: 1, post: 0.04, board: 0.03, first: 0.1, step: 0.42, over: 0.22 };
/** Bins stand this high; the boards between these heights are free for goods (m). */
const BINS = 0.2, REACH = [0.7, 1.45];
/** No more goods than this to begin with, spread over all of it. */
const MOST = 48;
/** From its front to where someone stands (m): hands go up and down before it. */
const AWAY = 0.35;

/** The upper sides of the boards. */
export const boardsOf = ({ levels }: Pick<ShelfSet, 'levels'>): number[] => Array.from({ length: levels }, (_, i) => SHELF.first + i * SHELF.step);
export const isOpen = (z: number): boolean => z > REACH[0] && z < REACH[1];
export const highOf = ({ type, levels }: ShelfSet): number => (type === 'flow' ? FLOW.high : SHELF.first + (levels - 1) * SHELF.step + SHELF.over);
export const deepOf = ({ type, depth }: ShelfSet): number => (type === 'flow' ? FLOW.deep : depth);

function solids({ set }: Made<ShelfSet>): Solid[] {
  const { type, bays, depth, filled } = set, wide = bays * SHELF.bay;
  // The post at each end is half its own and half of the shelf that is put there next.
  const frames = Array.from({ length: bays + 1 }, (_, i): Solid => {
    const half = i === 0 ? 1 : i === bays ? -1 : 0;
    return { part: 'post', shape: 'box', at: upon(0, 0, i * SHELF.bay - wide / 2 + (half * SHELF.post) / 4), size: [deepOf(set), SHELF.post / (half ? 2 : 1), highOf(set)] };
  });
  if (type === 'flow') return [...frames, ...laneSolids(wide)];
  return [...frames, ...boardsOf(set).map((z): Solid => {
    const high = SHELF.board + (isOpen(z) || !filled ? 0 : BINS);
    return { part: 'board', shape: 'box', at: upon(z - SHELF.board), size: [depth, wide, high], ...((isOpen(z) || !filled) && { top: true }) };
  })];
}

/** On the boards at hand height, the lower one first, bay by bay. */
function onBoards({ set }: Made<ShelfSet>, good: Pick<Good, 'size'>): Pose[] {
  const next = rng(311 * set.look);
  return boardsOf(set).filter(isOpen).flatMap((z) => Array.from({ length: set.bays }, (_, i) =>
    rowsOn({ part: 'board', shape: 'box', at: upon(z, 0, (i - (set.bays - 1) / 2) * SHELF.bay), size: [set.depth, SHELF.bay - SHELF.post, 0] }, good, next)).flat());
}

const isFlow = (set: ShelfSet): boolean => set.type === 'flow';

function stock(it: Made<ShelfSet>): { what: GoodId; at: Pose }[] {
  const { set } = it, next = rng(523 * set.look), share = set.filled / 100, what = isFlow(set) ? set.boxes : set.load;
  if (what === 'none') return [];
  if (isFlow(set)) return filledLanes(lanesOf(set.bays), what, share, next);
  const places = onBoards(it, typeOf(what)), some = Math.min(share, MOST / places.length);
  return places.filter(() => next() < some).slice(0, MOST).map((at) => ({ what, at }));
}

function counts(now: Now<ShelfSet, Count>, laid?: Good): void {
  const { it, m } = now, { set } = it, goods = now.goods();
  count(m, goods, laid, () => goods.length >= (isFlow(set) ? lanesOf(set.bays).length * inOne(goods[0].what) : onBoards(it, goods[0]).length));
}

export const shelf: Kind<ShelfSet, Count> = {
  id: 'shelf',
  group: 'storage',
  label: 'Shelf',
  hint: 'Small parts in bins',
  fields: {
    type: { type: 'choice', label: 'Type', options: [['boards', 'Shelves'], ['flow', 'Flow rack']], start: 'boards' },
    bays: { type: 'number', label: 'Bays', min: 1, max: 6, step: 1, start: 2, unit: '' },
    levels: { type: 'number', label: 'Levels', min: 3, max: 7, step: 1, start: 5, unit: '', when: ['type', 'boards'] },
    depth: { type: 'number', label: 'Depth', min: 0.3, max: 0.8, step: 0.05, start: 0.5, unit: 'm', when: ['type', 'boards'] },
    load: goodsField('load', { label: 'Loaded with', hint: 'At hand height, bins on the other shelves', options: [['box', 'Small boxes'], ['blank', 'Metal blocks'], ['bar', 'Round bars'], ['none', 'Nothing']], start: 'box', when: ['type', 'boards'] }),
    boxes: goodsField('boxes', { label: 'Loaded with', hint: 'Put in at the back, taken at the front', options: [['carton', 'Cartons'], ['tote', 'Totes'], ['none', 'Nothing']], start: 'carton', when: ['type', 'flow'] }, ({ size }) => !isNarrow(size)),
    filled: { type: 'number', label: 'Filled', min: 0, max: 100, step: 5, start: 80, unit: '%' },
    look: { type: 'number', label: 'Looks', min: 1, max: 8, step: 1, start: 1, unit: '' },
  },
  solids,
  grips: ({ set: { bays } }) => endsOf(bays * SHELF.bay).map(({ x, yaw }, i) => ({ field: 'bays', per: 1 / SHELF.bay, at: { x: 0, y: x, yaw: yaw + Math.PI / 2 }, across: 1 - i })),
  // Before every bay; behind it, where lanes are filled, after that.
  stands({ set }) {
    const x = deepOf(set) / 2 + AWAY, bays = Array.from({ length: set.bays }, (_, i) => (i - (set.bays - 1) / 2) * SHELF.bay);
    return [...bays.map((y) => ({ x, y, yaw: Math.PI })), ...(isFlow(set) ? bays.map((y) => ({ x: -x, y, yaw: 0 })) : [])];
  },
  nests: (it, good) => (isFlow(it.set) ? waysIn(lanesOf(it.set.bays), good.what) : onBoards(it, good)),
  stock,
  runs: {
    start: noGoods,
    step(now) {
      const { id, it: { set }, at, dt, around } = now;
      if (isFlow(set)) slide(lanesOf(set.bays), now.goods(), dt, () => around.allGoods().filter((g) => g.on !== id && (g.on || g.by)).map((g) => boxRound(g.size, into(at, around.where(g)))));
      counts(now);
    },
    laid: counts,
    lay: (now, good, at) => (isFlow(now.it.set) ? layIn(lanesOf(now.it.set.bays), now.goods(), good, at) : layFlat(solids(now.it), now.goods(), good, at)),
    frees: (now, good) => !isFlow(now.it.set) || isFirst(lanesOf(now.it.set.bays), now.goods(), good),
    says: sayCount,
  },
};
