/** What is fenced in with a light curtain or a fence door as the way in: who only walks by has no business there. */
import { flat, out } from '../../frames';
import type { Layout, Placed } from '../../layout';
import type { Spot } from '../../types';
import { type Disc, type Floor, LEAST, floorOf, roomAt, withMore } from '../ways/floor';
import { along } from './doors';
import type { Walker } from './walker';

interface Cells {
  /** The ways in, as something to walk round. */
  shut: readonly Disc[];
  /** The floor inside, in squares. */
  inside: ReadonlySet<number>;
}

/** The side of a square, how far from the middle of a way in both sides of it begin (m), and how many squares are looked at until it isn't a cell but a hall. */
const SQUARE = 0.25, OFF = 0.6, MANY = 6000;

const squareAt = (x: number, y: number): number => Math.round(x / SQUARE) * 65536 + Math.round(y / SQUARE);

/** The way in of a thing, its x through it; null for all others. */
function entryOf({ item: { at }, kind, it, solids }: Placed): { at: Spot; discs: Disc[] } | null {
  if (kind.id === 'curtain') return { at, discs: along({ at: { ...at, z: 0 }, size: [0, Number(it.set.width), 0] }) };
  const door = kind.id === 'fence' && solids.find((s) => s.moves);
  if (!door) return null;
  const { x, y, yaw } = door.at, isLong = door.size[0] >= door.size[1];
  return { at: { x, y, yaw: isLong ? yaw + Math.PI / 2 : yaw }, discs: along(door) };
}

/** The floor on the side of a way in that is shut in, or the smaller one of both; none where one gets round it, or where it is `known` from another way in. */
function insideOf(floor: Floor, at: Spot, known: ReadonlySet<number>): Set<number> {
  const sides = [OFF, -OFF].map((x) => { const p = out(at, flat(x)), seen = new Set([squareAt(p.x, p.y)]); return { seen, left: roomAt(floor, p.x, p.y) >= LEAST ? [[p.x, p.y]] : [] }; });
  if (sides.some(({ seen: [first] }) => known.has(first))) return new Set();
  for (let n = 0; n < MANY; n++) for (const [i, { seen, left }] of sides.entries()) {
    const next = left.shift();
    if (!next) return seen;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = next[0] + dx * SQUARE, y = next[1] + dy * SQUARE, key = squareAt(x, y);
      if (seen.has(key) || roomAt(floor, x, y) < LEAST) continue;
      if (sides[1 - i].seen.has(key)) return new Set();
      seen.add(key);
      left.push([x, y]);
    }
  }
  return new Set();
}

const kept = new WeakMap<Layout, Cells>();

function cellsOf(layout: Layout): Cells {
  let cells = kept.get(layout);
  if (!cells) {
    const entries = [...layout.items.values()].map(entryOf).filter((e) => e !== null), shut = entries.flatMap((e) => e.discs), inside = new Set<number>();
    // Pallets come and go: a cell goes on behind one that stands in its way in.
    const floor = withMore(floorOf({ ...layout, items: new Map([...layout.items].filter(([, { kind }]) => kind.id !== 'pallet')) }), shut);
    for (const { at } of entries) for (const square of insideOf(floor, at, inside)) inside.add(square);
    kept.set(layout, (cells = { shut, inside }));
  }
  return cells;
}

export const isInside = (layout: Layout, { x, y }: Pick<Spot, 'x' | 'y'>): boolean => cellsOf(layout).inside.has(squareAt(x, y));

/** Light curtains and fence doors, as something to walk round. */
export const waysIn = (layout: Layout): readonly Disc[] => cellsOf(layout).shut;

/** The same for those who only walk by, and nothing for others. */
export const cellsShut = ({ m, around: { layout } }: Walker): readonly Disc[] => (m.strolls ? waysIn(layout) : []);
