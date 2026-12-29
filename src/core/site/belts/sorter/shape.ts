/** The shape of a sorter: the loop on its legs, the belts and strips beside it, and its exits, each under a board with its letter. */
import { endsOf, flat, out, upon } from '../../frames';
import type { Kind, Port, Solid } from '../../kind';
import type { Pose, Spot } from '../../types';
import { SIDE, leg, opening } from '../belt';
import { CARRIER } from './drop';
import { REACH, WIDE } from './exits';
import { type Exit, type Plan, RADIUS, type SorterSet, along, planOf } from './oval';
import { BESIDE, STRIPS, WAITS, WIDTH } from './takes';

/** What carries: across the way of the loop, and how deep it hangs below its surface (m). */
export const LOOP = { wide: CARRIER.wide + 2 * SIDE, deep: 0.22 };
/** Over an exit (m): how far out it hangs, its size, how far its underside is over the rollers, and its posts. */
export const BOARD = { x: 1.72, thick: 0.04, wide: 0.62, high: 0.42, over: 0.62, post: 0.05, side: WIDE / 2 + 0.1 };
/** Over the belts of a way in, something reads the labels (m): how far along it stands, its size, and how far its head is over the belt. */
export const READER = { x: 0.36, long: 0.18, wide: WIDTH + 0.24, high: 0.14, over: 0.6, post: 0.05 };
/** The cabinet inside the loop, at its first turn (m). */
export const CABINET = { x: 0.35, size: [0.45, 1.1, 1.7] as const };
const DEEP = 0.12, PIECES = 6, LEGS = 2.2;

/** How far to the side an exit reaches that parcels come from, where it begins and where it is no wider than its rollers (m). */
export const flareOf = ({ drop }: Plan): { wide: number; from: number; to: number } => ({ wide: drop.slides + 0.34 - WIDE / 2, from: LOOP.wide / 2 + 0.01, to: 1.3 });

/** Where the legs of the loop stand. */
export function legsOn(plan: Plan): Spot[] {
  const n = Math.ceil(plan.straight / LEGS), on = [...Array.from({ length: n + 1 }, (_, i) => 0.1 + ((plan.straight - 0.2) * i) / n), ...[1, 2, 3].map((i) => plan.straight + (i * Math.PI * RADIUS) / 4)];
  return [0, plan.length / 2].flatMap((half) => on.map((s) => along(plan, half + s)));
}

const box = (part: string, frame: Spot, at: Pose, size: Solid['size']): Solid => ({ part, shape: 'box', at: out(frame, at), size });

function loop(plan: Plan, height: number): Solid[] {
  const { wide, deep } = LOOP, turn = Math.PI / PIECES, long = 2 * (RADIUS + wide / 2) * Math.tan(turn / 2), z = height - deep;
  return [0, plan.length / 2].flatMap((half) => [
    box('loop', along(plan, half + plan.straight / 2), upon(z), [plan.straight, wide, deep]),
    ...Array.from({ length: PIECES }, (_, i) => box('loop', along(plan, half + plan.straight + (i + 0.5) * turn * RADIUS), upon(z), [long, wide, deep])),
  ]);
}

function exit({ at }: Exit, plan: Plan, height: number): Solid[] {
  const { wide, from, to } = flareOf(plan), across = WIDE + 2 * SIDE, z = height - DEEP, board = height + BOARD.over;
  return [
    box('exit', at, upon(z, (from + REACH) / 2), [REACH - from, across, DEEP]),
    box('exit', at, upon(z, (from + to) / 2, -(across + wide) / 2), [to - from, wide, DEEP]),
    { ...leg(0, across, z), at: { ...out(at, flat(REACH - 0.15)), z: 0 } },
    ...[-1, 1].map((side) => box('post', at, upon(0, BOARD.x, side * BOARD.side), [BOARD.post, BOARD.post, board + BOARD.high])),
    box('board', at, upon(board, BOARD.x), [BOARD.thick, BOARD.wide, BOARD.high]),
  ];
}

/** `x` is along the way in, and `y` out from the middle of the loop. */
function wayIn(at: Spot, height: number): Solid[] {
  const z = height - DEEP, wide = WIDTH + 2 * SIDE, outer = BESIDE + wide / 2, inner = LOOP.wide / 2 + 0.01, end = STRIPS.from + STRIPS.long - 0.3;
  const piece = (from: number, to: number, far: number): Solid => box('strips', at, upon(z, (from + to) / 2, -(inner + far) / 2), [to - from, far - inner, DEEP]);
  const step = (end - WAITS) / 3, narrow = (outer - inner) / 3;
  return [
    box('way in', at, upon(z, WAITS / 2, -BESIDE), [WAITS, wide, DEEP]),
    ...[0, 1, 2].map((i) => piece(WAITS + i * step, WAITS + (i + 1) * step, outer - i * narrow * 0.8)),
    ...[0.12, WAITS - 0.08].map((x) => ({ ...leg(0, wide, z), at: { ...out(at, flat(x, -BESIDE)), z: 0 } })),
    ...[-1, 1].map((side) => box('post', at, upon(0, READER.x, -BESIDE + (side * (READER.wide - READER.post)) / 2), [READER.post, READER.post, height + READER.over])),
    box('reader', at, upon(height + READER.over, READER.x, -BESIDE), [READER.long, READER.wide, READER.high]),
  ];
}

const whole = ({ straight }: Plan): number => straight + 2 * RADIUS + LOOP.wide;

export const shape: Required<Pick<Kind<SorterSet>, 'solids' | 'ports' | 'opens' | 'grips' | 'sorts'>> = {
  solids(it) {
    const plan = planOf(it), { height } = it.set, [l, w, h] = CABINET.size;
    return [
      ...loop(plan, height),
      ...legsOn(plan).map((at): Solid => ({ ...leg(0, LOOP.wide - 0.2, height - LOOP.deep), at: { ...at, z: 0 } })),
      ...plan.exits.flatMap((e) => exit(e, plan, height)),
      ...plan.ways.flatMap(({ s }) => wayIn(along(plan, s), height)),
      { part: 'cabinet', shape: 'box', at: upon(0, CABINET.x - plan.straight / 2), size: [l, w, h] },
    ];
  },
  ports(it) {
    const plan = planOf(it), z = it.set.height;
    return [
      ...plan.ways.map(({ id, s }): Port => ({ id, way: 'in', at: { ...out(along(plan, s), flat(0, -BESIDE)), z }, width: WIDTH })),
      ...plan.exits.map(({ id, at }): Port => ({ id, way: 'out', at: { ...out(at, flat(REACH)), z }, width: WIDE })),
    ];
  },
  opens(it) {
    const plan = planOf(it), { height } = it.set, wide = WIDE + 2 * SIDE;
    const gap = (at: Spot, long: number): Solid => ({ ...opening(0, long, wide, height), at: { ...at, z: 0 } });
    return [...plan.ways.map(({ s }) => gap(out(along(plan, s), flat(WAITS / 2, -BESIDE)), WAITS)), ...plan.exits.map(({ at }) => gap(out(at, flat((REACH + 0.6) / 2)), REACH - 0.6))];
  },
  // Both ends of the loop: it grows by one place between exits after the other.
  grips: (it) => endsOf(whole(planOf(it))).map((at, i) => ({ field: 'apart', per: 1 / it.set.exits, at, across: 1 - i })),
  sorts: (it) => planOf(it).exits.map(({ id, letter }) => [id, letter] as const),
};
