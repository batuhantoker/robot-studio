/** Doors as those who walk see them: a leaf in their way they wait for, until it is out of it. */
import { out } from '../../frames';
import type { Solid } from '../../kind';
import type { Layout } from '../../layout';
import { covers, topOf } from '../../solids';
import { PERSON } from '../person';
import { type Disc, HEAD, STEP, fromSolid } from '../ways/floor';
import type { Walker } from './walker';

/** Whoever comes there. */
type Comer = Pick<Walker, 'around' | 'time'>;

export interface Leaf {
  item: string;
  solid: Solid;
}

interface Doors {
  /** Items with a door, by the square metres it can be met from. */
  near: Map<number, string[]>;
  time: number;
  /** Their leaves in this step, once somebody has asked. */
  leaves: Map<string, Leaf[]>;
}

/** From so far a door is looked at (m). */
const SEEN = 3;
/** So far before one that isn't open yet they stop (m). */
export const WAITS = 0.25;

/** Whether it is as high as a body, and not over its head. */
const isMet = (s: Solid): boolean => s.at.z < HEAD && topOf(s) > STEP;

const kept = new WeakMap<Layout, Doors>();
const key = (x: number, y: number): number => Math.floor(x) * 65536 + Math.floor(y);

function doorsOf({ around: { layout } }: Comer): Doors {
  let doors = kept.get(layout);
  if (doors) return doors;
  kept.set(layout, (doors = { near: new Map(), time: NaN, leaves: new Map() }));
  for (const [id, { kind, solids }] of layout.items) for (const s of kind.group === 'people' ? [] : solids) {
    // What moves inside a machine nobody meets.
    if (!s.moves || solids.some((o) => !o.moves && !o.mark && isMet(o) && covers(o, s.at.x, s.at.y))) continue;
    const far = SEEN + Math.max(s.size[0], s.size[1]) / 2;
    for (let i = Math.floor(s.at.x - far); i <= s.at.x + far; i++) for (let j = Math.floor(s.at.y - far); j <= s.at.y + far; j++) {
      const there = doors.near.get(key(i, j));
      if (!there) doors.near.set(key(i, j), [id]);
      else if (!there.includes(id)) there.push(id);
    }
  }
  return doors;
}

/** The leaves round a place that somebody would walk into, as they stand now. */
export function leavesNear(now: Comer, x: number, y: number): readonly Leaf[] {
  const doors = doorsOf(now), ids = doors.near.get(key(x, y));
  if (!ids) return [];
  if (doors.time !== now.time) [doors.time, doors.leaves] = [now.time, new Map()];
  return ids.flatMap((id) => {
    let leaves = doors.leaves.get(id);
    if (!leaves) doors.leaves.set(id, (leaves = now.around.solids(id).filter((s) => s.moves && isMet(s)).map((solid) => ({ item: id, solid }))));
    return leaves;
  });
}

/** The first leaf in the way of somebody who goes straight on, and how far it is until they touch it (m). */
function ahead(now: Comer, x: number, y: number, yaw: number, r: number): { far: number; item: string } | null {
  const c = Math.cos(yaw), n = Math.sin(yaw);
  let first: { far: number; item: string } | null = null;
  for (const { item, solid } of leavesNear(now, x, y)) if (fromSolid(solid, x, y) < SEEN) {
    for (let far = 0; far < Math.min(SEEN, first?.far ?? SEEN); far += 0.1) if (fromSolid(solid, x + far * c, y + far * n) < r + 0.02) first = { far, item };
  }
  return first;
}

export const untilDoor = (now: Comer, x: number, y: number, yaw: number, r: number): number => ahead(now, x, y, yaw, r)?.far ?? Infinity;

/** The item whose door somebody stands right before. */
export function doorBefore(now: Walker, x: number, y: number, yaw: number, r: number): string | null {
  const door = ahead(now, x, y, yaw, r);
  return door && door.far < WAITS + 0.4 ? door.item : null;
}

/** Something long and thin as what is walked round. */
export function along({ at, size }: Pick<Solid, 'at' | 'size'>): Disc[] {
  const n = Math.ceil(Math.max(size[0], size[1]) / 0.3), long = size[0] >= size[1], r = PERSON.r + 0.1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const by = (i / n - 0.5) * (long ? size[0] : size[1]), { x, y } = out(at, { x: long ? by : 0, y: long ? 0 : by, yaw: 0 });
    return { x, y, r };
  });
}

/** The leaves of a door that stays shut. */
export const shutLeaves = (now: Walker, item: string): Disc[] => now.around.solids(item).filter((s) => s.moves && isMet(s)).flatMap(along);
