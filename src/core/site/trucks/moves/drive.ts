/** Drives a truck along its way: gently off and gently in, round on the spot, and not into anybody. */
import { turned } from '../../frames';
import type { Solid } from '../../kind';
import type { PersonMemory } from '../../people/person';
import { untilDoor } from '../../people/walk/doors';
import { clean, toward } from '../../people/walk/walker';
import { fromSolid } from '../../people/ways/floor';
import type { Now } from '../../run/behaviour';
import { overlap } from '../../solids';
import type { Settings } from '../../types';
import { TRUCK, type TruckBody, boxAt } from '../body';
import type { Berth } from '../ways/berth';
import { AIR, SLIGHT, TURNS, besideIt, bulksOf, truckFloor } from '../ways/fits';
import { type Leg, type Run, SLOWS, TURN, runOf, spotOn, topAt } from '../ways/run';
import { hereOf, standAt } from './here';

/** Its own berth, which is where its item stands. */
export const HOME = 'home';

/** On its way out of one berth, if it stood in any, into another. */
export interface Way {
  from: Berth | null;
  to: string;
  berth: Berth;
  legs: Leg[];
  /** The leg it is on, and metres along it. */
  leg: number;
  s: number;
  /** So far it comes straight out at first (m). */
  comes: number;
}

export interface Driven extends TruckBody {
  way: Way | null;
  /** The item it is at, '' on its way; the berth it stands in or is on its way into or out of; and how fast it turns (rad/s). */
  in: string;
  berth: Berth | null;
  spin: number;
  /** Who is in its way, and for how many seconds it hasn't got on. */
  met: string;
  stuck: number;
}

export type Driver<M extends Driven = Driven> = Now<Settings, M>;

/** m/s². */
const SPEEDS_UP = 0.6;
/** On the spot (rad/s²). */
const TURNS_UP = 1.3;
/** So far ahead it looks, step by step, and so far it stays away from people, and before doors (m). */
const LOOKS = 2.2, STEP = 0.1, PEOPLE = 0.12, BEFORE = 0.2;
/** It counts on people to go on for so long as they do now (s). */
const SOON = 1;
/** Half of what it needs of a doorway (m). */
const HALF = TRUCK.wide / 2 + 0.05;

/** Where another truck is by the time it has come to a stop: both may be on their way to the same place. */
function stopOf({ around }: Driver, id: string): Solid[] {
  const { way, speed } = around.memory(id) as Driven;
  if (!way || !speed) return [];
  const leg = way.legs[way.leg], run = runOf(leg, truckFloor(around.layout));
  return [boxAt(spotOn(leg, run, Math.min(run.long, way.s + (speed * speed) / (4 * SLOWS))))];
}

/** How fast somebody walks along the stage's x and y (m/s). */
function walks({ around }: Driver, id: string): { vx: number; vy: number } {
  const { speed, at } = around.memory(id) as PersonMemory, yaw = around.layout.items.get(id)!.item.at.yaw + at.yaw;
  return { vx: speed * Math.cos(yaw), vy: speed * Math.sin(yaw) };
}

/** Who comes nearer than it likes when it goes on along a leg, and after how many metres. */
function whoIn(now: Driver, run: Run, leg: Leg, s: number): { id: string; far: number } | null {
  const here = hereOf(now), { around } = now, near = around.bodies().filter(({ id, x, y }) => around.layout.items.has(id) && Math.hypot(x - here.x, y - here.y) < LOOKS + 2);
  const people = near.filter((b) => b.part === undefined).map((b) => ({ ...b, ...walks(now, b.id), was: besideIt(here, b.x, b.y) - b.r })), trucks = near.flatMap((b) => (b.part === 0 ? [...bulksOf(around, b), ...stopOf(now, b.id)].map((s) => ({ id: b.id, s, air: [here, now.m.way!.berth].some((at) => overlap(s, boxAt(at, AIR)) > 0) ? 0 : 0.04, was: overlap(s, boxAt(here)) + 1e-3 })) : []));
  if (!near.length) return null;
  for (let far = STEP; far <= LOOKS && s + far - STEP < run.long; far += STEP) {
    const at = spotOn(leg, run, s + far), soon = Math.min(far / Math.max(now.m.speed, STEP), SOON);
    const who = people.find((b) => [0, soon].some((t) => { const gap = besideIt(at, b.x + b.vx * t, b.y + b.vy * t) - b.r; return gap < PEOPLE && gap < b.was - 0.01; })) ?? trucks.find((t) => overlap(t.s, boxAt(at, t.air)) > t.was);
    if (who) return { id: who.id, far: far - STEP };
  }
  return null;
}

/** Whoever is in the circle in which it turns, or right beside it where it turns only a little. */
function whoRound(now: Driver, yaw: number, isSlight: boolean): string {
  const here = hereOf(now), { x, y } = here, { around } = now, box = boxAt({ x, y, yaw }), was = boxAt(here);
  const meets = (s: Solid) => (isSlight ? overlap(s, box) > overlap(s, was) + 1e-3 : fromSolid(s, x, y) < TURNS - AIR);
  return around.bodies().find((b) => around.layout.items.has(b.id) && bulksOf(around, b).some(meets))?.id ?? '';
}

/** Round to where the leg goes; true once it is. */
function turns(now: Driver, yaw: number): boolean {
  const { m, dt } = now, off = turned(yaw - hereOf(now).yaw);
  if (Math.abs(off) < 1e-4) {
    m.spin = 0;
    return true;
  }
  m.speed = 0;
  m.met = whoRound(now, yaw, Math.abs(off) < SLIGHT);
  if (m.met) [m.spin, m.stuck] = [0, m.stuck + dt];
  else {
    m.spin = toward(m.spin, Math.sign(off) * Math.min(TURN, Math.max(0.05, Math.sqrt(2 * TURNS_UP * Math.abs(off)))), TURNS_UP * dt * (Math.abs(off) < 0.4 ? 3 : 1));
    m.stuck = 0;
    m.at.yaw = clean(turned(m.at.yaw + (Math.abs(m.spin * dt) > Math.abs(off) ? off : m.spin * dt)));
  }
  return false;
}

/** How fast it may go so far `off` a berth, or while it goes into it or out of it. */
const slowly = ({ pace }: Berth, off: number): number => Math.sqrt(pace * pace + 2 * SLOWS * Math.max(0, off));

/** On along its way by one step; true once it is there. */
export function drives(now: Driver, pace: number): boolean {
  const { m, dt, around: { layout } } = now, way = m.way!, leg = way.legs[way.leg], run = runOf(leg, truckFloor(layout)), isLast = way.leg === way.legs.length - 1, rest = run.long - way.s;
  if (rest < 1e-6) {
    if (!isLast) [way.leg, way.s, m.speed] = [way.leg + 1, 0, 0];
    else {
      standAt(now, way.berth);
      [m.in, m.berth, m.way, m.speed, m.spin, m.met, m.stuck] = [way.to, way.berth, null, 0, 0, '', 0];
    }
    return isLast;
  }
  const here = spotOn(leg, run, way.s), ahead = here.yaw + (leg.forks ? 0 : Math.PI), front = TRUCK.long / 2 - HALF;
  if (m.spin || m.speed < 0.02) if (!turns(now, here.yaw)) return false;
  const who = whoIn(now, run, leg, way.s);
  const door = untilDoor(now, here.x + front * Math.cos(ahead), here.y + front * Math.sin(ahead), ahead, HALF) - BEFORE, clear = Math.min(who?.far ?? Infinity, door), out = way.leg === 0 && way.s < way.comes && m.berth;
  const top = Math.min(pace, topAt(run, way.s), Math.sqrt(2 * SLOWS * rest), Math.sqrt(2 * SLOWS * Math.max(0, clear)), out ? out.pace : Infinity, isLast ? slowly(way.berth, rest - way.berth.straight) : Infinity);
  m.speed = m.speed < top ? Math.min(top, m.speed + SPEEDS_UP * dt) : Math.max(top, m.speed - 2 * SLOWS * dt);
  // The last bit isn't crept.
  if (rest < 0.03 && clear > 0 && pace) m.speed = Math.max(m.speed, 0.05);
  [m.met, m.stuck] = m.speed > 0.02 ? ['', 0] : [clear < 0.05 ? who?.id ?? 'door' : '', m.stuck + dt];
  way.s = Math.min(run.long, way.s + m.speed * dt);
  if (isLast && run.long - way.s < way.berth.straight) m.berth = way.berth;
  else if (way.leg || way.s >= way.comes) m.berth = null;
  if (m.speed) m.in = '';
  standAt(now, spotOn(leg, run, way.s));
  return false;
}
