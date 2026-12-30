/** Guide rails along a lane: which goods fit between them, and how they push straight what lies askew. */
import { into, out, turned } from '../../frames';
import { type Good, lengthAlong, wordsOf } from '../../goods';
import type { Port } from '../../kind';
import { GOODS } from '../../loose/ready';
import { aOf, capital } from '../../products/words';
import type { Now } from '../../run/behaviour';
import type { Pose } from '../../types';
import { bendOf, besideBend, isCurve } from './bend';
import { beyond } from './joint';
import type { Ride, Way } from './ride';

type Lying = Pick<Ride, 'side' | 'turn'>;

/** Air between the edge of the belt and a rail, and how far the rails open at a way in (m). */
const AIR = 0.02, FLARE = 0.06;
/** How far they push a good to the middle, and round, in a metre of its way (m, rad). */
const ASIDE = 0.3, ROUND = 1.5;

/** The longest and widest that rides on a belt: a tote, or in proportion where the belt is narrower. */
export const largest = (width: number): [long: number, wide: number] => [Math.min(GOODS.tote.size[0], 1.5 * width), Math.min(GOODS.tote.size[1], width)];

/** From the middle of a lane to its rails. */
export const inner = (width: number): number => width / 2 + AIR;

/** The same on the outside of a bend, where the corners of what goes round it swing out. */
export function outer(width: number, radius: number): number {
  const [long, wide] = largest(width);
  return Math.max(inner(width), Math.hypot(radius + wide / 2, long / 2) - radius + AIR / 2);
}

/** Where on the item a good lies that rides on a level way, or would at `s`. */
export function lieOn(way: Way, r: Ride, s = r.s): Pose {
  const at = way.at(s);
  return out(at, { x: 0, y: r.side, z: at.z, yaw: r.turn });
}

const across = (good: Good, turn: number): number => lengthAlong(good, turn + Math.PI / 2);
/** How far a good is turned against the nearest way it lies straight. */
const askew = (turn: number): number => turned(4 * turn) / 4;

/** How far a good reaches past a rail. */
export const over = (good: Good, { side, turn }: Lying, width: number): number => Math.abs(side) + across(good, turn) / 2 - inner(width);

const tooWide = (good: Good, turn: number, width: number): boolean => across(good, turn - askew(turn)) / 2 > inner(width);

/** Whether a good gets in between the rails, which push it straight then. */
export const fits = (good: Good, lies: Lying, width: number): boolean => !tooWide(good, lies.turn, width) && over(good, lies, width) <= FLARE;

/** What sticks out is pushed in and round while it goes on by `run` metres. */
export function guide(r: Ride, good: Good, width: number, run: number): void {
  const far = over(good, r, width), off = askew(r.turn);
  if (far <= 0) return;
  r.side -= Math.sign(r.side) * Math.min(Math.abs(r.side), far, ASIDE * run);
  r.turn -= Math.sign(off) * Math.min(Math.abs(off), ROUND * run);
}

const door = (now: Now, port: string): Port => now.around.layout.items.get(now.id)!.ports.find((p) => p.id === port)!;

/** How a good will lie when it has come to a way in: on a curve it still turns with that. One that isn't on the conveyor just before it lies straight, as far as can be told. */
export function lying(now: Now, port: string, good: Good): Lying {
  const { items, from } = now.around.layout, before = items.get(from.get(`${now.id}.${port}`)?.item ?? '');
  if (!before || good.on !== before.item.id) return { side: 0, turn: 0 };
  if (isCurve(before)) return besideBend(bendOf(before.it.set), good.at);
  const { y: side, yaw: turn } = into(door(now, port).at, now.around.where(good));
  return { side, turn };
}

/** The good that comes next to a way in, and how far its front is past that (m). */
export function nextIn(now: Now, port: string): { good: Good; front: number } | undefined {
  const { at, width } = door(now, port), here = into(now.at, at);
  const come = beyond(now, port, 'from').map(({ good, at: on }) => ({ good, p: into(here, on) })).filter(({ p }) => Math.abs(p.y) <= width / 2);
  return come.map(({ good, p }) => ({ good, front: p.x + lengthAlong(good, p.yaw) / 2 })).sort((a, b) => b.front - a.front)[0];
}

/** Why the good that stands at a way in can't come in between the rails; '' when it can, and when none is there. */
export function refused(now: Now, port: string, width: number): string {
  const { good, front } = nextIn(now, port) ?? {};
  if (!good || Math.abs(front!) > AIR || fits(good, lying(now, port, good), width)) return '';
  const what = aOf(wordsOf(good.what));
  return tooWide(good, lying(now, port, good).turn, width) ? `Too narrow for ${what}` : `${capital(what)} hangs too far over the edge`;
}
