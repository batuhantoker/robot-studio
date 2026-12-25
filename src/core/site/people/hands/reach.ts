/** One step of somebody's hands towards a place, over what is in between, with their body stepping up to it or back from it. */
import type { Vec3 } from '../../../math/linear/vec';
import { into, out, turned } from '../../frames';
import type { Pose, Spot } from '../../types';
import { PERSON } from '../person';
import { bodyMeets, loadMeets } from '../walk/others/meets';
import { type Deed, type Walker, clean, does, roundTo, spotOf, toward } from '../walk/walker';
import { type Block, blocksIn, clearOver, isFree, notBehind, roomAhead, roomOver, topUnder } from './ahead';
import { CLOSEST, NEAR, OPEN, READY, behind, deepOf, gripOf, wideOf } from './load';

/** How far hands reach from the middle of the body, how far they do it gladly, and how far ahead people like to have what they reach for (m). */
export const ARMS = 0.9, EASY = 0.6, AHEAD = 0.5;
/** So much further back they stand to take something, so that their arms pull it before their feet move (m). */
export const PULL = 0.05;
/** How fast hands are, without and with something in them (m/s), and how they get into it (m/s²). */
const FREE = { across: 1.2, up: 1.1, pull: 5 }, FULL = { across: 0.75, up: 0.6, pull: 2.4 };
/** Steps up to a thing and back (m/s), how fast the last millimetres beside it are put right (m/s), and something is turned in the hands (rad/s). */
const STEPS = 0.45, RIGHTS = 0.1, TURNS = 1.8;
/** What a bare hand takes up: away from the body, how far its fingers go down, and its height (m). */
export const HAND = { deep: 0.06, down: 0.02, tall: 0.1 };
/** Nothing is reached for or held over this height (m). */
const TALL = 1.95;
/** Something is let down on a place from this far over it at least (m), and what they take or bring back from over a conveyor is out of the way of the next one after so long (s). */
const OVER = 0.02, CLEARS = 1.4;
/** To let something down where others ride by they take the time that is left for it so many times, and this much more (s): so they don't change their mind halfway when it takes a little longer. */
const TIMES = 1.25, SPARE = 0.08;
/** The nearer to where they go the slower they get, hands with something in them and feet (m/s²). */
const SOFT = 1.4 * FULL.pull, NEARS = 1.6;
/** They walk upright until they are this near to where they bend down, and back only from this near to their own height (m); and what has to turn in their hands does so this far over its place, clear of what rides by (m). */
const BENDS = 0.25, ABOVE = 0.32;
const TINY = 1e-6;

/** What the hands do: where they go, seen from where one stands for it, and how far behind that one stands meanwhile. */
export interface Aim {
  at: Pose;
  off: number;
  /** It is a place to take something up from or to set it down on: they come from above. */
  over?: boolean;
}

/** The hands and what is in them as one box, seen from where they stand. */
interface Held extends Pose {
  size: Vec3;
}

function held({ m }: Walker, off: number): Held {
  const { load, hands } = m;
  if (load) return { x: load.x - off, y: load.y, z: load.z, yaw: load.yaw, size: load.size };
  const [x, y, z] = hands!;
  return { x: x - off, y, z: z - HAND.down, yaw: 0, size: [HAND.deep, Math.max(m.apart - OPEN, 0.05), HAND.tall] };
}

/** Where the hands' box is when they are at the sides of something that lies at `at`. */
export const handsAt = (size: Vec3, at: Pose): Pose => ({ ...at, z: at.z + gripOf(size) - HAND.down, yaw: 0 });

/** The body one step nearer to where it should stand. */
function stepTo(now: Walker, deed: Deed, off: number): void {
  const { m, dt } = now, left = off - deed.off, here = spotOf(now), on = out(deed.stand, { x: -deed.off, y: 0, yaw: 0 }), aside = Math.hypot(here.x - on.x, here.y - on.y);
  if (Math.abs(left) < TINY && aside < TINY) {
    m.sway = 0;
    return;
  }
  m.sway = Math.min(STEPS, m.sway + 1.2 * dt, Math.max(0.05, Math.sqrt(NEARS * Math.abs(left))));
  const next = deed.off + Math.sign(left) * Math.min(m.sway * dt, Math.abs(left)), to = out(deed.stand, { x: -next, y: 0, yaw: 0 }), still = aside > RIGHTS * dt ? 1 - (RIGHTS * dt) / aside : 0;
  const x = to.x + (here.x - on.x) * still, y = to.y + (here.y - on.y) * still, met = bodyMeets(now, x, y, PERSON.r);
  if (met) {
    [m.sway, m.met] = [0, met];
    return;
  }
  const p = into(now.at, { x, y, yaw: 0 });
  [m.at.x, m.at.y, deed.off] = [clean(p.x), clean(p.y), next];
}

/** How high a load goes on its way to `to` and back, over what is between, under what is above and through an open door; null when it doesn't get there. */
export function wayTo(now: Walker, item: string, stand: Spot, size: Vec3, to: Pose, but: string | null): number | null {
  const wide = wideOf(size, to.yaw), deep = deepOf(size, to.yaw), there = blocksIn(now, stand, item, [to.y - wide / 2, to.y + wide / 2], but);
  // The hands come from in front of the body, so on their way they are over all that is on that side.
  const from = READY[0] - HAND.deep / 2 - Math.max(behind(to.x - PULL, deep), AHEAD - to.x), between = blocksIn(now, stand, item, [Math.min(0, to.y) - wide / 2, Math.max(0, to.y) + wide / 2], but);
  const up = clearOver(between, Math.min(from, to.x - deep / 2), to.x + deep / 2, to.z + OVER, size[2]);
  return isFree(there, to.x, to.z, deep, size[2]) && up + size[2] < TALL && roomOver(between, to.x, to.z, deep, size[2]) >= up - to.z - TINY ? up : null;
}

/** Whether something may be at a place on its way up or down to `high`: clear of all, not under what it still has to get over, nor over what it has to get under. */
const goesIn = (blocks: readonly Block[], x: number, z: number, deep: number, h: number, high: number): boolean =>
  isFree(blocks, x, z, deep, h) && roomOver(blocks, x, z, deep, h) >= high - z - TINY && topUnder(blocks, x, z, deep) < high + 0.001;

/** One step of a box that is `deep` and `h` high: up to `high` over what is between, across, and down again. */
function steps(deed: Deed, blocks: readonly Block[], [x, y, z]: Vec3, [tx, ty, high]: Vec3, deep: number, h: number, { across, up, pull }: typeof FREE, dt: number): Vec3 {
  const dz = high - z, dx = tx - x, dy = ty - y, far = Math.hypot(dx, dy);
  deed.up = toward(deed.up, Math.sign(dz) * Math.min(up, Math.sqrt(1.4 * pull * Math.abs(dz))), 2 * pull * dt);
  const nz = Math.abs(dz) <= Math.abs(deed.up * dt) + 1e-4 ? high : z + deed.up * dt, room = far > TINY ? roomAhead(blocks, x - deep / 2, x + deep / 2, nz, h, dx) : 0;
  deed.across = Math.min(deed.across + pull * dt, across, Math.sqrt(1.4 * pull * Math.min(far, Math.abs(dx) > 1e-4 ? (room * far) / Math.abs(dx) : far)));
  const by = far > 0 ? Math.min((deed.across * dt + 1e-4) / far, 1) : 0, nx = x + dx * by;
  if (goesIn(blocks, nx, nz, deep, h, high)) return [nx, y + dy * by, nz];
  deed.across = 0;
  // Never into what they aren't in yet.
  if (isFree(blocks.filter((b) => isFree([b], x, z, deep, h)), x, nz, deep, h)) return [x, y, nz];
  deed.up = 0;
  return [x, y, z];
}

/** What they hold goes there; false when somebody is in the way. What turns in their hands turns where there is room. */
function carry(now: Walker, deed: Deed, [x, y, z]: Vec3, yaw: number, to: number): boolean {
  const load = now.m.load!, here = spotOf(now), next = { x: clean(x + deed.off), y: clean(y), z: clean(z), yaw: Math.abs(roundTo(load.yaw, to)) < 0.002 ? to : yaw };
  const hit = loadMeets(now, { ...load, ...next }, here, here, load, 'people');
  if (hit) now.m.met = hit.who;
  else Object.assign(load, next);
  return !hit;
}

/** What comes before `aim` where something stands beside the way: they go in as far as they can with it in the middle, and back only once it is there. */
function first(aim: Aim, { off: is }: Deed, { x, y, size: [, , h] }: Held, deep: number, see: (y: number) => Block[]): Aim {
  const { at, off } = aim;
  if (Math.abs(off - is) < TINY || Math.abs(at.y - y) < TINY || clearOver(see(at.y), Math.min(x, at.x) - deep / 2, Math.max(x, at.x) + deep / 2, at.z, h) + h <= TALL) return aim;
  return off < is ? { at: { ...at, x: NEAR + deep / 2 - off, y, z: at.z + OVER }, off } : { at: { ...at, x: NEAR + deep / 2 - is }, off: is };
}

/** How long it takes to get on by so much (s). */
const lasts = (by: number, fast: number, soft: number): number => (by > fast ** 2 / soft ? by / fast + fast / soft : 2 * Math.sqrt(Math.max(by, 0) / soft));

/** How long it is until what they hold lies in its place (s). */
function until({ off: is }: Deed, { x, y, z }: Held, { at, off }: Aim, turn: number): number {
  const across = lasts(Math.hypot(at.x - x, at.y - y), FULL.across, SOFT), down = lasts(z - at.z - OVER, FULL.up, SOFT);
  return Math.max(across, down, lasts(is - off, STEPS, NEARS), Math.abs(turn) / TURNS) + lasts(OVER, FULL.up, SOFT);
}

/** On towards `aim` by one step; gives what is left of the way (m), and Infinity where there is none or something comes before it. */
export function reach(now: Walker, deed: Deed, aim: Aim): number {
  const { m, dt } = now, { load } = m, how = load ? FULL : FREE, box = held(now, deed.off), { size, z } = box, h = size[2];
  does(m, 'stands', dt);
  m.speed = 0;
  // A half turn needs room, so it is done before they go in with it.
  const turn = load ? roundTo(box.yaw, aim.at.yaw) : 0, yaw = turned(box.yaw + Math.min(Math.max(turn, -TURNS * dt), TURNS * dt)), turns = Math.abs(turn) > 0.3;
  const deep = Math.max(deepOf(size, box.yaw), deepOf(size, yaw)), wide = Math.max(wideOf(size, box.yaw), wideOf(size, yaw)), soon = !load ? 0 : aim.over ? TIMES * until(deed, box, aim, turn) + SPARE : CLEARS;
  const see = (y: number) => blocksIn(now, deed.stand, deed.item, [Math.min(box.y, y) - wide / 2, Math.max(box.y, y) + wide / 2], deed.good, soon), next = load && !turns ? first(aim, deed, box, deep, see) : aim;
  const { at: to, off, over } = next, ty = turns ? 0 : to.y, all = see(ty), blocks = to.x > box.x ? all : notBehind(all, box.x, z, h);
  const clear = (least: number, from: number, till: number) => clearOver(blocks, Math.min(from, till) - deep / 2, Math.max(from, till) + deep / 2, least, h);
  const was = [m.at.x, m.at.y, deed.off] as const, closest = (at: number) => (load ? NEAR + deepOf(size, yaw) / 2 : CLOSEST) - at, ahead = Math.max(box.x, closest(Math.max(deed.off - STEPS * dt, off)));
  // Back they go no further than their arms are long.
  const till = Math.min(off, Math.max(deed.off, Math.sqrt(Math.max(ARMS ** 2 - box.y ** 2, 0)) - box.x));
  const goes = off > deed.off || !load || (!turns && goesIn(blocks, ahead, z, deep, h, clear(over ? to.z + OVER : to.z, ahead, to.x)));
  const walks = load && deed.off - off > BENDS && (goes || turns), rises = load && off > deed.off && to.z - z > BENDS && roomOver(blocks, box.x, z, deep, h) >= to.z - z;
  if (goes && !rises) stepTo(now, deed, till);
  // Their feet have moved, not what they hold.
  if (load) load.x = clean(box.x + deed.off);
  // While they step up to it they hold it close.
  const near = closest(deed.off), tx = turns ? near : Math.min(Math.max(to.x, near), load && off < deed.off - 0.05 ? near + 0.12 : ARMS - deed.off), x = Math.max(box.x, near);
  const there = Math.abs(to.x - x) < 0.002 && Math.abs(to.y - box.y) < 0.002 && !turns, keeps = Math.max(walks ? z : 0, turns && over ? Math.min(z, to.z + ABOVE) : 0);
  // It is only kept high where that doesn't take it over something it has to go in under.
  const lowest = there || !over ? to.z : to.z + OVER, isOver = clear(keeps, x, tx) <= keeps + TINY && topUnder(blocks, (x + tx) / 2, keeps + TINY, deep + Math.abs(tx - x)) < clear(lowest, x, tx) + 0.001;
  const low = isOver ? Math.max(lowest, keeps) : lowest;
  // Never down through what they are still over.
  const down = clear(low, x, tx), high = down < z ? clear(Math.max(low, topUnder(blocks, x, z, deep)), x, tx) : down;
  const isOpen = high + h <= TALL && roomOver(blocks, x, z, deep, h) >= high - z - TINY;
  // From under something they first come out the way they went in.
  const at = steps(deed, blocks, [x, box.y, z], isOpen ? [tx, ty, high] : [near, box.y, clearOver(blocks, near - deep / 2, x + deep / 2, z, h)], deep, h, how, dt);
  if (!load) m.hands = [clean(at[0] + deed.off), clean(at[1]), clean(at[2] + HAND.down)];
  else if (!carry(now, deed, at, isFree(blocks, at[0], at[2], deep, h) ? yaw : load.yaw, to.yaw)) {
    // It stays where it is, and so do they unless they only step back from it.
    if (near > box.x) [m.at.x, m.at.y, deed.off] = was;
    [load.x, deed.across, deed.up] = [clean(box.x + deed.off), 0, 0];
  }
  if (high + h > TALL || next !== aim) return Infinity;
  return Math.max(Math.hypot(to.x - at[0], to.y - at[1]), Math.abs(to.z - at[2]), Math.abs(roundTo(load?.yaw ?? 0, load ? to.yaw : 0)) * 0.2);
}
