/** The room an arm takes up on the stage, now and on its way, and whether two arms would meet there. */
import { between } from '../../../math/linear/segment';
import type { Vec3 } from '../../../math/linear/vec';
import { out } from '../../frames';
import type { Arm, Bar, Leg } from '../arm/types';
import { type Held, carriedTo, heldAt } from './held';
import { barOf as panel } from './panel';

/** An arm in one pose, from its foot to what it holds. */
export type Room = readonly Bar[];

/** A way is looked at every so often (s), and so much air stays between two arms, as either gets on in between, and less of it by a foot (m); those that are nearer to each other already get no nearer. */
const EVERY = 0.1, AIR = 0.1, FOOT = 0.03, NEARER = 0.005;
/** Of a slow way it is enough to look every so far (m). */
const SLOWLY = 0.05;
/** So far in each other are two that touch, as bars are wider than what they stand for (m). */
const IN = 0.03;

/** A good as one bar, and more exactly as some that are about half as wide as it is. */
function barOf(arm: Arm, q: readonly number[], { good: { size: [l, w, h] }, hold }: Held): Bar {
  const at = heldAt(arm, q, hold), [n, m] = l > w ? [Math.round((2 * l) / w), 2] : [2, Math.round((2 * w) / l)], wide = Math.hypot(l / n, w / m) / 2, end = Math.min(wide, h / 2);
  return {
    from: [at.x, at.y, at.z + h], to: [at.x, at.y, at.z], wide: Math.hypot(l, w) / 2,
    fine: () => Array.from({ length: n * m }, (_, i) => {
      const { x, y } = out(at, { x: (((i % n) + 0.5) / n - 0.5) * l, y: ((Math.floor(i / n) + 0.5) / m - 0.5) * w, yaw: 0 });
      return { from: [x, y, at.z + h - end], to: [x, y, at.z + end], wide };
    }),
  };
}

export const roomAt = (arm: Arm, q: readonly number[], held: Held | null): Room =>
  (held ? [...arm.bars(q), held.fixed ? panel(carriedTo(arm, q, held.fixed), held.good.size) : barOf(arm, q, held)] : arm.bars(q));

/** Ways with nothing in its hand, each looked at once. */
const known = new WeakMap<Leg, Room[]>();

/** What is left of a way from that moment on. */
export function wayOf(arm: Arm, leg: Leg, held: Held | null, t = 0): Room[] {
  const every = Math.max(EVERY, leg.pace ? SLOWLY / leg.pace : 0);
  const looks = (from: number) => Array.from({ length: Math.ceil(Math.max(leg.time - from, 0) / every) + 1 }, (_, i) => roomAt(arm, leg.at(Math.min(from + i * every, leg.time)), held));
  if (held) return looks(t);
  const all = known.get(leg) ?? looks(0);
  known.set(leg, all);
  return t > 0 ? all.slice(Math.min(Math.floor(t / every), all.length - 1)) : all;
}

/** The least and the most that an arm takes up along each axis. */
type Box = readonly [lo: Vec3, hi: Vec3];
const boxes = new WeakMap<Room, Box>();

function boxOf(room: Room): Box {
  const was = boxes.get(room);
  if (was) return was;
  const most = (by: 1 | -1) => [0, 1, 2].map((k) => by * Math.max(...room.map((b) => Math.max(by * b.from[k], by * b.to[k]) + b.wide))) as Vec3, box: Box = [most(-1), most(1)];
  boxes.set(room, box);
  return box;
}

const isFar = ([a, b]: Box, [c, d]: Box, than: number): boolean => a[0] - d[0] > than || c[0] - b[0] > than || a[1] - d[1] > than || c[1] - b[1] > than || a[2] - d[2] > than || c[2] - b[2] > than;

const airBetween = (m: Bar, n: Bar): number => between(m.from, m.to, n.from, n.to) - m.wide - n.wide;
const finely = (m: Bar): readonly Bar[] => m.fine?.() ?? [m];

/** Whether there is less air than that between two bars; they are looked at more closely only when they are near. */
const isNear = (m: Bar, n: Bar, than: number): boolean => airBetween(m, n) < than && (!(m.fine || n.fine) || finely(m).some((a) => finely(n).some((b) => airBetween(a, b) < than)));

/** The bars next to their feet only turn on the spot. */
const nearer = (p: Room, q: Room, than: number): boolean => p.some((m, i) => q.some((n, j) => i + j > 0 && isNear(m, n, i && j ? than : Math.min(than, FOOT))));

/** The least air between two arms, or anything above `enough`. */
const gap = (p: Room, q: Room, enough: number): number =>
  Math.min(...p.flatMap((m, i) => q.flatMap((n, j) => { const air = i + j > 0 ? airBetween(m, n) : Infinity; return air < enough ? finely(m).flatMap((a) => finely(n).map((b) => airBetween(a, b))) : [air]; })));

/** How near two arms may come that are here and there now (m). */
export const airOf = (p: Room, q: Room): number => Math.min(AIR, gap(p, q, AIR + NEARER) - NEARER);

/** Whether one reaches into the other. */
export const reachesIn = (p: Room, q: Room): boolean => gap(p, q, 0) < -IN;

/** Whether one of these poses comes too near to one of those, whenever each of them is there. */
export const meets = (a: readonly Room[], b: readonly Room[], air = AIR): boolean => a.some((p) => b.some((q) => !isFar(boxOf(p), boxOf(q), Math.max(air, 0)) && nearer(p, q, air)));

/** The places where an arm can make room for others. */
export class Yields {
  private last = 0;

  constructor(private readonly rooms: readonly Room[]) {}

  /** Whether it is out of the way in one of them. That is often the same one as before. */
  isOpen(way: readonly Room[]): boolean {
    const { rooms, last } = this, isClear = (i: number) => i < rooms.length && !meets([rooms[i]], way);
    if (isClear(last)) return true;
    const at = rooms.findIndex((_, i) => i !== last && isClear(i));
    if (at >= 0) this.last = at;
    return at >= 0;
  }
}
