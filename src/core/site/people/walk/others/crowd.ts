/** Everyone on the floor as somebody who walks there sees them: where they are, where they are going, and what they carry. */
import type { Good } from '../../../goods';
import type { Solid } from '../../../kind';
import type { Layout } from '../../../layout';
import type { Asks, Body } from '../../../run/behaviour';
import { type Boxed, boxRound } from '../../hands/lean';
import { PERSON } from '../../person';
import { type Floor, floorOf, itemsNear, withMore } from '../../ways/floor';
import { AIR } from '../shape';
import { BEAT, type Walker, type WalkerMemory, spotOf } from '../walker';

export interface Someone {
  id: string;
  /** Each part of a truck is a `robot` to people; a `thing` is a good that lies on the floor. */
  what: 'person' | 'robot' | 'thing';
  x: number;
  y: number;
  yaw: number;
  r: number;
  /** m/s along x and y, and for how many seconds they have been where they are. */
  vx: number;
  vy: number;
  still: number;
  /** What they remember, when they are people of this kind. */
  m: WalkerMemory | null;
  /** Whom a truck asks to make way, and the way it shows it is on. */
  asks?: Asks;
  line?: Asks['line'];
}

/** A good on something, and what it takes up on the stage. */
export interface Lying extends Boxed {
  good: Good;
}

/** Everyone but one of them, and those of these who are near them in this step. */
interface Eyes {
  all: readonly Someone[];
  near: readonly Someone[];
  time: number;
}

interface Crowd {
  time: number;
  all: Map<string, Someone>;
  /** What each of them sees; anew when somebody comes or goes. */
  eyes: Map<string, Eyes>;
  /** The goods by the item they are on; looked up when somebody asks. */
  goods: Map<string | null, Good[]> | null;
  /** The floor with the robots that stand on it, and which these are. */
  ground: Floor | null;
  robots: string;
}

/** Slower than this is standing still (m/s), and after so long a robot isn't about to go on (s). */
const STILL = 0.04, STANDS = 0.5;
/** As high as this a robot is in the way, with so much air round it (m). */
const TALL = 2.2, ROUND = 0.02;
/** Up to here somebody is near (m). */
const NEAR = 10;

const crowds = new WeakMap<Layout, Crowd>();

/** Everyone as they are in this step. People see each other through it; who else is there is seen here once a step for all of them. */
function crowdOf({ time, around }: Walker): Crowd {
  let crowd = crowds.get(around.layout);
  if (!crowd) crowds.set(around.layout, (crowd = { time: NaN, all: new Map(), eyes: new Map(), goods: null, ground: null, robots: '' }));
  if (crowd.time === time) return crowd;
  const dt = time - crowd.time, there = new Set<string>(), { all, eyes } = crowd;
  const see = (what: Someone['what'], { id, x, y, r, asks, line }: Body) => {
    const was = all.get(id);
    there.add(id);
    if (was?.m) return;
    if (!was || !(dt > 0)) {
      all.set(id, { id, what, x, y, yaw: 0, r, vx: 0, vy: 0, still: 1, m: null, asks, line });
      eyes.clear();
      return;
    }
    const near = Math.min(1, dt / 0.15);
    was.vx += ((x - was.x) / dt - was.vx) * near;
    was.vy += ((y - was.y) / dt - was.vy) * near;
    was.still = Math.hypot(x - was.x, y - was.y) > STILL * dt ? 0 : was.still + dt;
    Object.assign(was, { x, y, r, asks, line });
  };
  for (const b of around.bodies()) {
    if (b.part === undefined) see(around.layout.items.has(b.id) ? 'person' : 'robot', b);
    else see('robot', { ...b, id: `${b.id} ${b.part}` });
  }
  for (const { id, on, by, at: { x, y }, size: [l, w] } of around.allGoods()) if (!on && !by) see('thing', { id, x, y, r: Math.hypot(l, w) / 2 });
  for (const [id, { m }] of all) if (!m && !there.has(id)) {
    all.delete(id);
    eyes.clear();
  }
  const robots = robotsIn(crowd).map(({ x, y, r }) => `${x} ${y} ${r}`).join();
  if (robots !== crowd.robots) [crowd.robots, crowd.ground] = [robots, null];
  [crowd.time, crowd.goods] = [time, null];
  return crowd;
}

/** The robots that stand there. */
const robotsIn = ({ all }: Crowd): Someone[] => [...all.values()].filter((o) => o.what === 'robot' && o.still > STANDS);

/** A robot, and not a part of a truck. */
export const isArm = ({ around: { layout } }: Walker, { id, what }: Someone): boolean => what === 'robot' && !layout.items.has(id.split(' ')[0]);

function withRobots(layout: Layout, robots: readonly Someone[]): Floor {
  const solids = robots.map(({ x, y, r }): Solid => ({ part: 'robot', shape: 'drum', at: { x, y, z: 0, yaw: 0 }, size: [2 * (r + ROUND), 2 * (r + ROUND), TALL] }));
  return withMore(floorOf(layout), robots.map(({ x, y, r }) => ({ x, y, r: r + PERSON.r + AIR })), solids);
}

/** The floor with the robots that stand on it, which are in the way of hands and of what these hold like any thing. */
export function groundOf(now: Walker): Floor {
  const crowd = crowdOf(now);
  return (crowd.ground ??= withRobots(now.around.layout, robotsIn(crowd)));
}

/** What somebody would find if there were no robots, or only no trucks. */
export function without<T>(now: Walker, gone: 'robots' | 'trucks', look: () => T): T {
  const crowd = crowdOf(now), own = eyesOf(now), { ground } = crowd, { all } = own, stays = (o: Someone) => o.what !== 'robot' || (gone === 'trucks' && isArm(now, o));
  [crowd.ground, own.all] = [withRobots(now.around.layout, robotsIn(crowd).filter(stays)), all.filter(stays)];
  try {
    return look();
  } finally {
    [crowd.ground, own.all] = [ground, all];
  }
}

/** Tell the others where one is now. */
export function appear(now: Walker, r: number): void {
  const { all, eyes } = crowdOf(now), { x, y, yaw } = spotOf(now), { m } = now, was = all.get(now.id), moves = m.speed > STILL || Math.abs(m.sway) > STILL;
  if (was?.m === m) {
    [was.x, was.y, was.yaw] = [x, y, yaw];
    was.still = moves ? 0 : was.still + now.dt;
    return;
  }
  all.set(now.id, { id: now.id, what: 'person', x, y, yaw, r, vx: 0, vy: 0, still: 1, m });
  eyes.clear();
}

function eyesOf(now: Walker): Eyes {
  const { all, eyes } = crowdOf(now);
  let own = eyes.get(now.id);
  if (!own) eyes.set(now.id, (own = { all: [...all.values()].filter((s) => s.id !== now.id), near: [], time: NaN }));
  return own;
}

/** Everyone else. */
export const others = (now: Walker): readonly Someone[] => eyesOf(now).all;

/** Everyone else within `NEAR` metres. */
export function near(now: Walker): readonly Someone[] {
  const own = eyesOf(now);
  if (own.time === now.time) return own.near;
  const { x, y } = spotOf(now);
  own.time = now.time;
  return (own.near = own.all.filter((o) => (o.x - x) ** 2 + (o.y - y) ** 2 < NEAR * NEAR));
}

export const someone = (now: Walker, id: string): Someone | undefined => crowdOf(now).all.get(id);

/** Where somebody will be `after` so many seconds, as far as one can tell. */
export function whereIn({ x, y, vx, vy, still, m }: Someone, time: number, after: number, to: [number, number]): void {
  const last = m ? m.ahead.length / 2 - 1 : 0;
  if (!m || last < 1) {
    const by = m || still > 0.5 ? 0 : after;
    [to[0], to[1]] = [x + vx * by, y + vy * by];
    return;
  }
  const u = Math.min(Math.max((time + after - m.then) / BEAT, 0), last), i = Math.min(Math.floor(u), last - 1), t = u - i, a = m.ahead;
  to[0] = a[2 * i] + (a[2 * i + 2] - a[2 * i]) * t;
  to[1] = a[2 * i + 1] + (a[2 * i + 3] - a[2 * i + 1]) * t;
}

/** The goods on the things round a place, as they are now. */
export function goodsNear(now: Walker, x: number, y: number): Lying[] {
  const crowd = crowdOf(now), { layout } = now.around;
  if (!crowd.goods) {
    crowd.goods = new Map();
    for (const good of now.around.allGoods()) {
      const there = crowd.goods.get(good.on);
      if (there) there.push(good);
      else crowd.goods.set(good.on, [good]);
    }
  }
  // Who takes one or sets one down in this step changes the list: a good that isn't there any more is left out.
  return itemsNear(floorOf(layout), x, y).flatMap((id) => (crowd.goods!.get(id) ?? []).filter((g) => g.on === id).map((good) => ({ good, ...boxRound(good.size, now.around.where(good)) })));
}
