/** Where a truck has room: all of it, turned the way it will be there. */
import { flat, into } from '../../frames';
import type { Solid } from '../../kind';
import type { Layout } from '../../layout';
import { type Floor, HEAD, STEP, floorOf, fromSolid, solidsNear, withMore } from '../../people/ways/floor';
import type { Around, Body } from '../../run/behaviour';
import { overlap, topOf } from '../../solids';
import type { Spot } from '../../types';
import { TRUCK, type TruckBody, boxAt, halvesAt } from '../body';
import { hereOf } from '../moves/here';
import type { Berth } from './berth';

/** So much wider than a person it is while a way is looked for (m); that its ends fit too is looked at along the line that is found. */
const WIDER = 0.34;
/** Air it has on all sides (m), and the circle in which it turns on the spot. */
export const AIR = 0.05;
export const TURNS = Math.hypot(TRUCK.long, TRUCK.wide) / 2 + AIR;
/** Less than this it turns anywhere (rad). */
export const SLIGHT = 0.12;
/** The base of a robot that says no more of itself (m). */
const BASE = 0.25;
/** Deeper than this it stands in something (m); and so much narrower than a pallet the forks are on each side. */
export const IN = 0.02;
const BARE = (TRUCK.wide - TRUCK.forks) / 2;
/** A door is no thicker than this (m), and gone through this straight at least (the cosine). */
const LEAF = 0.2, STRAIGHT = 0.94;

const floors = new WeakMap<Layout, Floor>();
/** The items that the solids on a floor are of. */
const items = new WeakMap<Solid, string>();

/** The floor as people know it, with the doors as they are when they are shut. */
export function truckFloor(layout: Layout): Floor {
  const was = floors.get(layout), doors: Solid[] = [];
  if (was) return was;
  for (const { item, kind, solids } of layout.items.values()) if (kind.group !== 'people') for (const s of solids) {
    items.set(s, item.id);
    if (s.moves && !s.mark) doors.push(s);
  }
  const floor = { ...withMore(floorOf(layout), [], doors), wide: WIDER };
  floors.set(layout, floor);
  return floor;
}

const drum = ({ x, y }: Body, r: number): Solid => ({ part: 'body', shape: 'drum', at: { x, y, z: 0, yaw: 0 }, size: [2 * r, 2 * r, HEAD] });

/** Somebody as what others run into: a robot is its stand, another truck a box. */
export function bulksOf(around: Around, b: Body): readonly Solid[] {
  const item = around.layout.items.get(b.id)?.item;
  if (!item) return b.solids?.length ? b.solids : [drum(b, BASE)];
  if (b.part === undefined) return [drum(b, b.r)];
  return b.part ? [] : [boxAt(hereOf({ at: item.at, m: around.memory(b.id) as TruckBody }))];
}

const isMet = (s: Solid): boolean => s.at.z < HEAD && topOf(s) > STEP;

export const turnsAt = (floor: Floor, others: readonly Solid[], x: number, y: number): boolean =>
  ![...solidsNear(floor, x, y), ...others].some((s) => isMet(s) && fromSolid(s, x, y) < TURNS);

/** Whether it goes straight through a door, and not along it. */
const isThrough = ({ moves, at, size: [l, w] }: Solid, yaw: number): boolean => !!moves && Math.min(l, w) < LEAF && Math.abs(l < w ? Math.cos(yaw - at.yaw) : Math.sin(yaw - at.yaw)) > STRAIGHT;

/** Whether it stands in line with a berth, as it does on its way in and out; past it there is what it is a berth of. */
function isInLine(berth: Berth, at: Spot): boolean {
  const { x, y, yaw } = into(berth, at);
  return x < 0.05 && Math.abs(y) < 0.08 && Math.abs(Math.sin(yaw)) < 0.1;
}

/** How deep its two halves stand in something (m): what only the forks have room beside is in the way of the rest of it. */
type Deep = readonly [head: number, rest: number];
const deepIn = (s: Solid, at: Spot): Deep => { const [head, rest] = halvesAt(at); return [overlap(s, head), overlap(s, rest)]; };

/** What is nearer to it at some spots than it would go, but for what they are a berth `of`, and how deep it stands in that. */
export type Near = ReadonlyMap<Solid, Deep>;

/** From where it stands now it has to get away whatever it stands in, but it goes nowhere where it would stand in something; nor would it touch another truck, which can go. */
export function nearTo(floor: Floor, others: readonly Solid[], now: Spot & { of?: string }, goals: readonly Berth[]): Near {
  const near = new Map<Solid, Deep>();
  for (const at of [now, ...goals]) for (const s of [...solidsNear(floor, at.x, at.y), ...others]) {
    if (!isMet(s) || overlap(s, boxAt(at, AIR)) <= 0 || (at.of && items.get(s) === at.of)) continue;
    const [head, rest] = deepIn(s, at), most = s.part === 'truck' ? 1e-3 : IN, was = near.get(s) ?? [0, 0];
    if (at === now || (head < most && rest < ('bare' in at ? BARE : most))) near.set(s, [Math.max(was[0], head), Math.max(was[1], rest)]);
  }
  return near;
}

/** What it would stand in with its middle at a spot, but for the doors it goes through and the berths it is on its way into or out of; what was too near before mustn't come any nearer. */
export function meetsAt(floor: Floor, others: readonly Solid[], at: Spot, berths: readonly Berth[], near?: Near): Solid | undefined {
  const body = boxAt(at, AIR), own = berths.filter((b) => isInLine(b, at)).map((b) => b.of);
  const isHit = (s: Solid) => { const was = near?.get(s); return overlap(s, body) > 1e-3 && (!was || deepIn(s, at).some((deep, i) => deep > was[i] + 1e-3)); };
  return [...solidsNear(floor, at.x, at.y), ...others].find((s) => isMet(s) && isHit(s) && !own.includes(items.get(s)!) && !isThrough(s, at.yaw));
}

/** From a truck that is at a spot to a point beside it (m); 0 in it. */
export function besideIt(at: Spot, x: number, y: number): number {
  const p = into(at, flat(x, y));
  return Math.hypot(Math.max(0, Math.abs(p.x) - TRUCK.long / 2), Math.max(0, Math.abs(p.y) - TRUCK.wide / 2));
}
