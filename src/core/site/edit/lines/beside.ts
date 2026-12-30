/** What stands beside a line that something is built on goes along when a place of it gets longer: robots with their place, what they work with along with them, and fences corner by corner. */
import { flat, into, out } from '../../frames';
import type { Solid } from '../../kind';
import { made } from '../../kinds';
import type { Layout, Placed } from '../../layout';
import type { Item, Path, Placement, Site, Spot } from '../../types';
import { changed, moved } from '../change';
import { type Move, carry, neat, neatSpot } from '../snap/grid';
import { inWalls, withWalls } from '../walls/held';
import { joined } from './joined';

/** What is further off than that has nothing to do with a line; and what is so near to a robot belongs to it (m). */
const BESIDE = 8, BY = 3;

/** A place on the line as it was, and how it goes: as a whole, and at both of its ends, the back one first. */
interface Piece {
  at: Spot;
  half: number;
  side: number;
  goes: Move;
  ends: readonly [Move, Move];
}

/** How everything that is joined to a changed piece goes; what stays has no move. */
export type Moves = ReadonlyMap<string, Move | null>;
type Point = Pick<Spot, 'x' | 'y'>;

const stay: Move = (p) => p;
const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const bedOf = (solids: readonly Solid[]) => { const [long, wide] = solids.find((s) => s.part === 'rollers')!.size; return { half: long / 2, side: wide / 2 }; };

function offFrom({ at, half, side }: Piece, { x, y }: Point): number {
  const p = into(at, flat(x, y));
  return Math.hypot(Math.max(Math.abs(p.x) - half, 0), Math.max(Math.abs(p.y) - side, 0));
}

class Beside {
  private readonly pieces: ReadonlyMap<string, Piece>;
  /** The robots that go along, and how. */
  readonly robots: readonly { robot: Placement; move: Move }[];

  constructor({ items, site }: Layout, item: Item, moves: Moves) {
    const { item: { at }, kind, solids } = items.get(item.id)!, was = bedOf(solids), now = bedOf(kind.solids(made(kind, item))), end = (s: number) => carry(out(at, flat(s * was.half)), out(item.at, flat(s * now.half)));
    const others = [...moves].map(([id, move]) => { const p = items.get(id)!, goes = move ?? stay; return [id, { at: p.item.at, ...bedOf(p.solids), goes, ends: [goes, goes] }] as const; });
    this.pieces = new Map<string, Piece>([[item.id, { at, ...was, goes: carry(at, item.at), ends: [end(-1), end(1)] }], ...others]);
    this.robots = (site.robots ?? []).flatMap((robot) => { const piece = this.pieces.get(String(robot.set?.on)) ?? this.nearest(robot.at); return piece ? [{ robot, move: piece.goes }] : []; });
  }

  has(id: string): boolean {
    return this.pieces.has(id);
  }

  private nearest(p: Point): Piece | undefined {
    const [first] = [...this.pieces.values()].map((piece) => ({ piece, off: offFrom(piece, p) })).sort((a, b) => a.off - b.off);
    return first.off < BESIDE ? first.piece : undefined;
  }

  /** For things that go as one: with the robot that works with one of them, with one close by, or else with the nearest place. */
  moveOf(all: readonly Placed[]): Move | undefined {
    const ids = all.map((p) => p.item.id), off = ({ robot }: { robot: Placement }) => Math.min(...all.map((p) => apart(p.item.at, robot.at)));
    const its = this.robots.find(({ robot }) => Object.values(robot.set ?? {}).some((v) => ids.includes(String(v)))) ?? this.robots.filter((r) => off(r) < BY).sort((a, b) => off(a) - off(b))[0];
    return its?.move ?? all.map((p) => this.nearest(p.item.at)).find(Boolean)?.goes;
  }

  /** Each corner goes for itself, beside the changed piece with the end of it that is nearer. */
  pathOf({ item, it: { path } }: Placed, home: Spot): Path {
    return path.map(([x, y]) => {
      const p = out(item.at, flat(x, y)), piece = this.nearest(p), to = into(home, piece ? piece.ends[into(piece.at, p).x > 0 ? 1 : 0](p) : p);
      return [neat(to.x), neat(to.y)];
    });
  }
}

/** `now` is the site in which this item is as it will be, and all that is joined to it where it goes. */
export function alongside(layout: Layout, now: Site, item: Item, moves: Moves): Site {
  const { items } = layout, beside = new Beside(layout, item, moves), inWall = withWalls(layout, [...items.keys()].filter((id) => items.get(id)!.kind.wall)), seen = new Set<string>(), to: Record<string, Spot> = {}, paths: [id: string, path: Path][] = [];
  const goes = (id: string, at: Spot, move: Move): Spot => {
    const next = neatSpot(move(at));
    return next.x === at.x && next.y === at.y && next.yaw === at.yaw ? at : (to[id] = next);
  };
  for (const { robot: { key, at }, move } of beside.robots) goes(key, at, move);
  for (const [id, p] of items) {
    if (seen.has(id) || beside.has(id)) continue;
    if (p.it.path.length) {
      // Whoever walks a round starts from where they stand; else that is only where its corners are given from.
      const home = p.kind.group === 'people' ? goes(id, p.item.at, beside.moveOf([p]) ?? stay) : p.item.at, path = beside.pathOf(p, home);
      if (path.some((corner, i) => corner.some((v, k) => v !== p.it.path[i][k]))) paths.push([id, path]);
    } else if (!inWall.has(id)) {
      const all = [...joined(layout, [id])].map((o) => items.get(o)!), move = beside.moveOf(all);
      for (const o of all) {
        seen.add(o.item.id);
        if (move) goes(o.item.id, o.item.at, move);
      }
    }
  }
  return paths.reduce((site, [id, path]) => inWalls(layout, changed(site, id, { path }), id), moved(now, to));
}
