/** What somebody would walk into: people, robots, doors and things, with their body or with what they carry. */
import { out } from '../../../frames';
import type { Solid } from '../../../kind';
import { overlap, topOf } from '../../../solids';
import type { Pose, Spot } from '../../../types';
import { STANDS, floorOf, fromSolid, itemsNear, roomAt, solidsNear } from '../../ways/floor';
import { leavesNear } from '../doors';
import { type Load, type Walker, spotOf } from '../walker';
import { goodsNear, near } from './crowd';

/** What is in the way when it isn't somebody. */
export const WALL = 'wall';
/** Air round people, and round what is carried (m). */
const AIR = 0.012;
/** Goods reach out over the edge of what they lie on by this much at most (m), and at any moment something this high may ride by on a conveyor (m). */
const HANGS = 0.15, RIDES = 0.3;

/** Who somebody's body would come nearer to at a place than it may, or into what they carry, or into which door; '' when into none. */
export function someoneMeets(now: Walker, x: number, y: number, r: number): string {
  const here = spotOf(now);
  for (const o of near(now)) {
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < r + o.r + 0.01 && d < Math.hypot(o.x - here.x, o.y - here.y) - 1e-9) return o.id;
    const theirs = o.m?.load && Math.hypot(o.x - x, o.y - y) < 1.4 ? loadBox(o, o.m.load) : null;
    if (theirs && fromSolid(theirs, x, y) < r + AIR && fromSolid(theirs, x, y) < fromSolid(theirs, here.x, here.y) - 1e-9) return o.id;
  }
  for (const { item, solid } of leavesNear(now, x, y)) {
    const d = fromSolid(solid, x, y);
    if (d < r + 0.01 && d < fromSolid(solid, here.x, here.y) - 1e-9) return item;
  }
  return '';
}

/** The same, and `WALL` for all that stands there. */
export function bodyMeets(now: Walker, x: number, y: number, r: number): string {
  const here = spotOf(now), floor = floorOf(now.around.layout), room = roomAt(floor, x, y);
  return someoneMeets(now, x, y, r) || (room < STANDS - 1e-3 && room < roomAt(floor, here.x, here.y) - 1e-9 ? WALL : '');
}

/** What somebody who stands at `at` carries, as a solid on the stage. */
export const loadBox = (at: Spot, load: Load): Solid => ({ part: 'load', shape: 'box', at: { ...out(at, { x: load.x, y: load.y, yaw: load.yaw }), z: load.z }, size: load.size });

export interface Hit {
  who: string;
  /** How deep it would be in there (m), and up to where that goes. */
  deep: number;
  top: number;
}

/** So much higher than usual they hold something at the most, and so far over what is in the way (m). */
export const RISES = 0.45, OVER = 0.03;

/** Whether they can lift it over that. */
export const isLow = (load: Load, { who, top }: Hit): boolean => who === WALL && top + OVER - load.z < RISES;

/** All that a load would be in there. */
function hits(now: Walker, at: Spot, load: Load, only?: 'people'): Hit[] {
  const { layout } = now.around, box = loadBox(at, load), { x, y } = box.at, round = Math.hypot(load.size[0], load.size[1]) / 2,
    floor = floorOf(layout), all: Hit[] = [];
  const isBeside = (low: number, high: number) => low < box.at.z + box.size[2] && high > box.at.z, meets = (who: string, s: Solid) => {
    const deep = overlap(box, s);
    if (deep > 0.001) all.push({ who, deep, top: topOf(s) });
  };
  for (const o of near(now)) {
    if (Math.abs(o.x - x) > 2 || Math.abs(o.y - y) > 2) continue;
    const deep = o.r + AIR - fromSolid(box, o.x, o.y);
    if (deep > 0) all.push({ who: o.id, deep, top: Infinity });
    if (o.m?.load) meets(o.id, loadBox(o, o.m.load));
  }
  if (only) return all;
  for (const { item, solid } of leavesNear(now, x, y)) meets(item, solid);
  if (roomAt(floor, x, y) > round + HANGS) return all;
  for (const s of solidsNear(floor, x, y)) if (isBeside(s.at.z, topOf(s))) meets(WALL, s);
  for (const { at: on, size: [l, w, h] } of goodsNear(now, x, y)) if (isBeside(on.z, on.z + h)) meets(WALL, { part: 'good', shape: 'box', at: on, size: [l + AIR, w + AIR, h] });
  for (const id of itemsNear(floor, x, y)) {
    const { ports, solids } = layout.items.get(id)!;
    if (ports.length) for (const s of solids) if (s.top && isBeside(topOf(s), topOf(s) + RIDES)) meets(WALL, { ...s, at: { ...s.at, z: topOf(s) }, size: [s.size[0], s.size[1], RIDES] });
  }
  return all;
}

/** Who or what a load would come deeper into if somebody went from `here` to `there` with it, and how high that is; null when nothing. */
export function loadMeets(now: Walker, load: Load, here: Spot, there: Spot, from: Pose = load, only?: 'people'): Hit | null {
  const all = hits(now, there, load, only);
  if (!all.length) return null;
  const was = hits(now, here, { ...load, ...from }, only);
  return all.find((h) => h.deep > Math.max(0, ...was.filter((w) => w.who === h.who).map((w) => w.deep)) + 1e-6) ?? null;
}
