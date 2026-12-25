/** The sliding door of a fence: it hangs on a rail over the posts, and runs along the bay beside its own, where it is in nobody's way. */
import { flat, into, out, upon } from '../../frames';
import type { Solid } from '../../kind';
import { overlap } from '../../solids';
import type { Spot } from '../../types';
import type { Side } from './sides';
import type { Span } from './strip';

export interface Door {
  /** The face of the post it shuts against, looking the way it opens. */
  at: Spot;
  /** From that post to the next (m). */
  bay: number;
  /** The side of the fence it runs on: 1 to the left of that look, -1 to the right. */
  hand: 1 | -1;
}

/** How thick a post is (m). */
export const POST = 0.05;
/** Posts at a door are this high, whatever the fence is. The leaf's lower and upper edge, how far it is from the posts' middle and how thick, and from where it goes: from beside one post over the other (m). */
export const DOOR = { tall: 2.3, low: 0.1, high: 2.28, off: 0.062, deep: 0.03, from: 0.01, over: 0.045 };
/** The rail: its underside, and how high and wide it is with what holds it (m). */
export const TRACK = { z: 2.31, size: 0.05 };
/** The fork at the foot of a post that the leaf shuts into: how far it reaches into the bay, its lower edge and its height (m). */
export const CATCH = { reach: 0.03, z: 0.16, tall: 0.06 };
/** The outside of all this but the handle, from the posts' middle (m). */
const OUTSIDE = 0.1;
/** The bays that are tried in a side (m), for a leaf over 1, 0.8 or 0.6. */
const BAYS = [1.02, 0.82, 0.62];
/** Between a door and the next post, nothing narrower is put in; and the panel it slides along is no wider than this, air included (m). */
const STRIP = 0.12, ALONG = 1.34;

/** How far the leaf has gone when it is `open` from 0 to 1 (m): it sets off and arrives gently. */
export const slid = (bay: number, open: number): number => bay * open * open * (3 - 2 * open);

/** A box beside the fence, given along the door, outwards and upwards. */
function beside({ at, hand }: Door, part: string, [x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span): Solid {
  const { x, y, yaw } = out(at, flat((x0 + x1) / 2, (hand * (y0 + y1)) / 2));
  return { part, shape: 'box', at: upon(z0, x, y, yaw), size: [x1 - x0, y1 - y0, z1 - z0] };
}
const round = (off: number, wide: number): Span => [off - wide / 2, off + wide / 2];

export function leafOf(door: Door, open: number): Solid {
  const gone = slid(door.bay, open);
  return { ...beside(door, 'door', [DOOR.from + gone, door.bay + DOOR.over + gone], round(DOOR.off, DOOR.deep), [DOOR.low, DOOR.high]), moves: true };
}

const railOf = (door: Door, along: Span): Solid => beside(door, 'door rail', along, round(DOOR.off, TRACK.size), [TRACK.z, TRACK.z + TRACK.size]);

/** What of a door stays: its rail, held `from` one post `to` another, the catch, and the floor under the leaf when it is open, so that everyone keeps clear of it. */
export const stillOf = (door: Door, from: number, to: number): Solid[] => [
  railOf(door, [from, to]),
  beside(door, 'door', [-POST, DOOR.from], [POST / 2, OUTSIDE], [CATCH.z, CATCH.z + CATCH.tall]),
  beside(door, 'door', [door.bay, 2 * door.bay + DOOR.over], [POST / 2, OUTSIDE], [0, DOOR.low - 0.005]),
];

export interface Place {
  door: Door;
  side: Side;
  /** The free part of the side it is in, without the posts it needs at the ends, and what stays open of that. */
  free: Span;
  room: Span;
  way: Span;
}

/** The sides in the order they are tried, and where on each the door is wanted. */
function wanted(sides: readonly Side[], where: string): [Side, number][] {
  if (where === 'none') return [];
  if (where === 'start') return sides.map((s) => [s, 0]);
  if (where === 'end') return sides.map((s): [Side, number] => [s, s.length]).reverse();
  let left = sides.reduce((sum, s) => sum + s.length, 0) / 2 + 1e-6;
  const middle = sides.findIndex((s) => (left -= s.length) < 0);
  return sides.map((s, i) => ({ s, off: Math.abs(i - middle) })).sort((a, b) => a.off - b.off).map(({ s }) => [s, s.length / 2]);
}

/** Where a door fits into the first side that has room for it and for where it slides to, clear of what is there; on the `outer` side of the fence if it can be, 1 being to the left. */
export function placeDoor(sides: readonly Side[], posts: readonly Spot[], where: string, there: readonly Solid[], outer: 1 | -1): Place | null {
  for (const [side, want] of wanted(sides, where)) {
    const line = posts.map((p) => into(side.at, p)), least = (t: number) => (line.some((p) => Math.abs(p.x - t) < 1e-3 && Math.abs(p.y) < 1e-3) ? 0 : POST);
    const rooms = side.free.map((free) => ({ free, room: [free[0] + least(free[0] - POST / 2), free[1] - least(free[1] + POST / 2)] as const }));
    for (const bay of BAYS) for (const left of [outer, -outer]) {
      const long = 2 * bay + POST, places: (Place & { off: number })[] = [];
      for (const { free, room } of rooms) for (const to of [1, -1] as const) {
        const last = room[1] - long;
        if (last < room[0] - 1e-9) continue;
        const near = Math.min(Math.max(want - (to > 0 ? bay : 2 * long - bay) / 2, room[0]), last);
        const from = to > 0 && near - room[0] < POST + STRIP ? room[0] : to < 0 && last - near < POST + STRIP ? last : near;
        const door: Door = { at: out(side.at, to > 0 ? flat(from) : flat(from + long, 0, Math.PI)), bay, hand: left === to ? 1 : -1 }, way: Span = to > 0 ? [from, from + bay] : [from + bay + POST, from + long];
        const taken = [beside(door, 'door', [-POST, long], [POST / 2, OUTSIDE], [0, DOOR.tall]), railOf(door, [-POST, Math.min(bay + POST + ALONG, to > 0 ? room[1] - from : from + long - room[0]) + POST])];
        if (!there.some((s) => taken.some((t) => overlap(s, t) > 1e-6))) places.push({ door, side, free, room, way, off: Math.abs((way[0] + way[1]) / 2 - want) });
      }
      if (places.length) return places.reduce((best, p) => (p.off < best.off - 1e-9 ? p : best));
    }
  }
  return null;
}
