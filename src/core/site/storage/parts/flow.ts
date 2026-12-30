/** Sloping lanes with rollers: goods are put in at the back, slide to the front by themselves, and are taken there. */
import { leaning, turned, upon } from '../../frames';
import { type Good, type GoodId, typeOf } from '../../goods';
import type { Solid } from '../../kind';
import type { LooseId } from '../../loose/ready';
import { isNarrow, isTaken } from '../../loose/taken';
import { type Boxed, boxRound } from '../../people/hands/lean';
import { SLIP } from '../../run/lay';
import { overlap } from '../../solids';
import type { Pose } from '../../types';

/** Its depth and how high its posts are; how long its lanes are, how far apart, and how much they slope (m, rad). */
export const FLOW = { deep: 1.65, high: 1.9, long: 1.6, wide: 0.5, tilt: (7 * Math.PI) / 180, levels: 3, first: 0.35, step: 0.5 };
/** How fast they slide (m/s), and how near they get to each other: fingers go in between (m); less than this is no move at all (m). */
const SPEED = 0.3, GAP = 0.04, REST = 1e-6;
/** What the rollers carry. */
const RIDES = { takes: ['carton', 'tote', 'box'] satisfies LooseId[], carries: ({ size }: { size: readonly number[] }): boolean => !isNarrow(size) };

const [COS, SIN] = [Math.cos(FLOW.tilt), Math.sin(FLOW.tilt)];
/** The stop at the low end of a lane, from the middle. */
const STOP = (FLOW.long * COS) / 2;

export interface Lane {
  y: number;
  /** Of its surface at the stop. */
  z: number;
}

export const lanesOf = (bays: number): Lane[] =>
  Array.from({ length: 2 * bays * FLOW.levels }, (_, i) => ({ y: ((i % (2 * bays)) - bays + 0.5) * FLOW.wide, z: FLOW.first + Math.floor(i / (2 * bays)) * FLOW.step }));

/** Where a good lies whose front is `s` from the stop. */
function at({ y, z }: Lane, { size: [l] }: Pick<Good, 'size'>, s: number, yaw = 0): Pose {
  const c = s + l / 2;
  return { x: STOP - c * COS, y, z: z + c * SIN, yaw, ...leaning(FLOW.tilt, yaw - Math.PI) };
}
const frontOf = ({ size: [l], at: { x } }: Good): number => (STOP - x) / COS - l / 2;
const isIn = ({ y, z }: Lane, { x, y: v, z: h }: Pose): boolean => Math.abs(v - y) < 0.1 && Math.abs(h - z - (STOP - x) * (SIN / COS)) < 0.1;

/** The goods in a lane, the one at the front first. */
const inLane = (lane: Lane, goods: readonly Good[]): Good[] => goods.filter((g) => isIn(lane, g.at)).sort((a, b) => b.at.x - a.at.x);

const solidOf = ({ at: on, size }: Boxed, air = 0): Solid => ({ part: 'good', shape: 'box', at: on, size: [size[0] + 2 * air, size[1], size[2]] });

/** On by one step; what is `held` by somebody is in the way of the next one until it is out of the lane. */
export function slide(lanes: readonly Lane[], goods: readonly Good[], dt: number, held: () => readonly Boxed[]): void {
  let all: readonly Boxed[] | undefined;
  for (const lane of lanes) {
    let free = 0;
    for (const good of inLane(lane, goods)) {
      const front = frontOf(good), s = Math.max(free, front - SPEED * dt), to = at(lane, good, s, good.at.yaw);
      const stays = front - s > REST && (all ??= held()).some((h) => h.at.x > to.x && overlap(solidOf(h), solidOf(boxRound(good.size, to), GAP)) > 0);
      if (!stays) good.at = to;
      free = (stays ? front : s) + good.size[0] + GAP;
    }
  }
}

/** The one at the stop. */
export const isFirst = (lanes: readonly Lane[], goods: readonly Good[], good: Good): boolean => frontOf(good) < 0.002 && lanes.some((lane) => inLane(lane, goods)[0]?.id === good.id);

/** At the high end of each lane. */
export const waysIn = (lanes: readonly Lane[], what: GoodId): Pose[] => (isTaken(RIDES, what) ? lanes.map((lane) => at(lane, typeOf(what), FLOW.long - typeOf(what).size[0])) : []);

/** Where a good lies that is let go at the high end of a lane, if the last one in it has moved on far enough. */
export function layIn(lanes: readonly Lane[], goods: readonly Good[], good: Good, to: Pose): Pose | null {
  const [way, i] = waysIn(lanes, good.what).map((p, n) => [p, n] as const).find(([p]) => Math.hypot(p.x - to.x, p.y - to.y, p.z - to.z) < SLIP.by) ?? [];
  if (!way || i === undefined) return null;
  const last = inLane(lanes[i], goods.filter((g) => g.id !== good.id)).at(-1), yaw = Math.abs(turned(to.yaw)) > Math.PI / 2 ? Math.PI : 0;
  return last && frontOf(last) + last.size[0] + GAP > FLOW.long - good.size[0] ? null : at(lanes[i], good, FLOW.long - good.size[0], yaw);
}

/** How many of a kind there is room for in a lane. */
export const inOne = (what: GoodId): number => Math.floor((FLOW.long + GAP) / (typeOf(what).size[0] + GAP));

/** Lanes filled from the stop on, `share` of each more or less. */
export const filledLanes = (lanes: readonly Lane[], what: GoodId, share: number, next: () => number): { what: GoodId; at: Pose }[] =>
  lanes.flatMap((lane) => Array.from({ length: inOne(what) }, () => next() < share).filter(Boolean).map((_, i) => ({ what, at: at(lane, typeOf(what), i * (typeOf(what).size[0] + GAP), next() < 0.5 ? Math.PI : 0) })));

/** Each level in two steps that stay under its slope. */
export const laneSolids = (wide: number): Solid[] =>
  Array.from({ length: 2 * FLOW.levels }, (_, i): Solid => {
    const rear = i % 2, z = FLOW.first + Math.floor(i / 2) * FLOW.step + (rear * FLOW.long * SIN) / 2;
    return { part: 'lane', shape: 'box', at: upon(z - 0.08, ((rear ? -1 : 1) * FLOW.deep) / 4), size: [FLOW.deep / 2, wide, 0.08] };
  });
