/** One step of somebody on the move: on along their line, a little to the side, and round to where they go. */
import { into, turned } from '../../frames';
import { PERSON } from '../person';
import { SLOWS, SPEEDS_UP, type Track, fastAt, placeAt, pointAt, sidesAt, yawAt } from '../ways/track';
import { WAITS, untilDoor } from './doors';
import { sideways } from './others/choose';
import { near } from './others/crowd';
import { type Hit, OVER, RISES, WALL, bodyMeets, isLow, loadMeets } from './others/meets';
import { discsOf, reachOf } from './shape';
import { turnsTo } from './turn';
import { type Walker, clean, does, roundTo, spotOf, toward } from './walker';

/** Steps to the side or back (m/s). */
export const SHUFFLES = 0.45;
/** They set off once they are turned to where they go but for this much, and are at full pace from here on (rad). */
const TURNED = 1.15, STRAIGHT = 0.6;
/** So near the end of their way they turn to what they came for (m). */
const ENDS = 0.45;
/** How a step aside begins and ends: by this much a second, and pulled sideways by this at most (m/s²). */
const SOFT = 2.2, PULL = 1.1;
/** That they have stood, up to so long (s), is only forgotten once they have gone so far on (m). */
const STOOD = 2, FORGETS = 0.5;
/** So long they hold something high after it had to be (s). */
const RAISED = 1.5;

/** How fast one may go on toward whoever or whatever is in front (m/s), so as to stop before them. */
function behind(now: Walker, yaw: number, r: number): number {
  const { x, y } = spotOf(now), c = Math.cos(yaw), n = Math.sin(yaw), more = reachOf(now.m.load);
  let most = Infinity;
  for (const o of near(now)) if (Math.abs(o.x - x) < 4 && Math.abs(o.y - y) < 4) for (const d of discsOf(o)) {
    const dx = d.x - x, dy = d.y - y, ahead = dx * c + dy * n, off = Math.abs(dy * c - dx * n), wide = r + d.r + 0.02;
    if (ahead <= 0 || ahead > 3 || off >= wide) continue;
    const gap = ahead - more - Math.sqrt(wide * wide - off * off) - 0.02, goes = o.m ? Math.max(0, o.m.speed * Math.cos(o.yaw - yaw)) : Math.max(0, o.vx * c + o.vy * n);
    most = Math.min(most, Math.sqrt(goes * goes + 2 * SLOWS * Math.max(gap, 0)));
  }
  // Before a door they stop a little earlier, but where they would stand in its way they go on through.
  return Math.min(most, Math.sqrt(2 * SLOWS * Math.max(untilDoor(now, x, y, yaw, r) - WAITS - more, 0)));
}

/** Stand them at a place on the stage, unless they or what they carry would be in something there; tells who or what that is. */
function stand(now: Walker, x: number, y: number, r: number): string {
  const { at, m } = now, here = spotOf(now), met = bodyMeets(now, x, y, r) || (m.load && carries(now, { ...here, x, y }));
  if (met) return met;
  const p = into(at, { x, y, yaw: 0 });
  [m.at.x, m.at.y] = [clean(p.x), clean(p.y)];
  return '';
}

/** What their load would come into there; over what is low enough they lift it. */
function carries(now: Walker, there: { x: number; y: number; yaw: number }): string {
  const { m } = now, hit = loadMeets(now, m.load!, spotOf(now), there);
  return hit ? lifts(now, hit) : '';
}

function lifts({ m }: Walker, hit: Hit): string {
  if (isLow(m.load!, hit)) [m.high, m.raised] = [Math.max(m.high, Math.min(RISES, m.high + hit.top + OVER - m.load!.z)), RAISED];
  return hit.who;
}

/** How fast they go aside next (m/s): softly off, and softly in to what is `left`. */
function sideStep(sway: number, left: number, most: number, dt: number): number {
  const pull = Math.min(Math.max(SOFT * SOFT * left - 2 * SOFT * sway, -PULL), PULL), next = Math.min(Math.max(sway + pull * dt, -most), most);
  return Math.abs(next) < 0.004 && Math.abs(left) < 0.004 ? 0 : clean(next);
}

/** Which way they turn, on the stage: to where the line leads a little further on; with something in their hands, to where that will be. */
function heading({ m }: Walker, track: Track): number {
  const { s, aside } = m.walk!;
  if (!m.load) return yawAt(track, s + 0.12 + 0.25 * m.speed) + Math.atan2(m.sway, Math.max(m.speed, 0.4));
  const [x, y] = placeAt(track, s, aside), [u, v] = placeAt(track, s + m.load.x, aside), over = Math.max(0, s + m.load.x - track.long), end = yawAt(track, track.long);
  const dx = u - x + over * Math.cos(end), dy = v - y + over * Math.sin(end);
  return Math.hypot(dx, dy) < 0.15 ? yawAt(track, s) : Math.atan2(dy, dx);
}

/** On along the line; true once they are at its end and face the way they should. */
export function follow(now: Walker, track: Track, pace: number, stop: number): boolean {
  const { m, dt } = now, walk = m.walk!, rest = track.long - walk.s, facing = walk.goal.yaw === null ? null : turned(walk.goal.yaw - now.at.yaw);
  if (walk.steps) return shuffle(now, track, stop, facing);
  if (rest <= 1e-9) {
    [m.speed, m.sway] = [0, 0];
    does(m, 'stands', dt);
    if (facing === null) return true;
    const { left, hit } = turnsTo(now, facing);
    if (hit) [m.met, m.stuck] = [lifts(now, hit), m.stuck + dt];
    return stepsIn(now, track) && left === 0;
  }
  const yaw = heading(now, track), off = Math.abs(roundTo(m.at.yaw + now.at.yaw, yaw));
  const sets = rest < ENDS && m.speed > 0.05 ? 1 : Math.min(Math.max((TURNED - off) / (TURNED - STRAIGHT), 0), 1);
  const top = Math.min(pace * m.haste * sets, fastAt(track, walk.s), Math.sqrt(2 * SLOWS * Math.max(0, stop - walk.s)), behind(now, yawAt(track, walk.s), PERSON.r));
  m.speed = m.speed < top ? Math.min(top, m.speed + SPEEDS_UP * dt) : Math.max(top, m.speed - 2 * SLOWS * dt);
  // The last bit isn't crept.
  if (rest < 0.03 && m.speed < 0.08 && top > 0) m.speed = 0.08;
  advance(now, track, top);
  // Near the end they turn to what they came for while they slow down.
  const to = facing !== null && rest < ENDS && Math.abs(roundTo(m.at.yaw, facing)) < 2 ? facing : turned(yaw - now.at.yaw), idle = m.speed < 0.02 && sets === 1;
  const was = m.at.yaw, { hit } = idle ? { hit: null } : turnsTo(now, to);
  if (hit) m.met = lifts(now, hit);
  // Where there is no room to turn with what they carry, or not far to go, they go on sideways.
  const getsOn = (hit?.who === WALL || (sets === 0 && rest < ENDS)) && m.speed < 0.05 ? sidles(now, track, stop) : !hit && (m.speed >= 0.08 || (sets < 1 && m.at.yaw !== was));
  const left = m.speed < 0.08 ? 0 : Math.max(0, Math.min(m.stuck, STOOD) - (STOOD / FORGETS) * m.speed * dt);
  [m.stuck, m.met] = getsOn ? [left, ''] : [m.stuck + dt, m.met];
  does(m, m.speed > 0.01 ? 'walks' : 'stands', dt);
  return false;
}

/** On by one step and to the side, or by as much of that as there is room for. */
function advance(now: Walker, track: Track, top: number): void {
  const { m, dt } = now, walk = m.walk!, rest = track.long - walk.s, [left, right] = sidesAt(track, pointAt(track, walk.s)), room = Math.max(0, 0.7 * rest), want = Math.min(Math.max(m.side, -right, -room), left, room);
  m.sway = sideStep(m.sway, want - walk.aside, m.speed < 0.05 && top > 0.05 ? 0.08 : sideways(m.speed), dt);
  // On the outside of a bend a step along the line is a longer one.
  const go = m.speed * dt, was = spotOf(now), [nx, ny] = placeAt(track, walk.s + go, walk.aside), by = Math.min(go / Math.max(Math.hypot(nx - was.x, ny - was.y) / Math.max(go, 1e-9), 1), rest);
  let met = '';
  if (!by && !m.sway) return;
  for (const [ds, da] of [[by, m.sway * dt], [by, 0], [0, m.sway * dt]]) {
    if (!ds && !da) continue;
    const [x, y] = placeAt(track, walk.s + ds, walk.aside + da);
    met = stand(now, x, y, PERSON.r);
    if (met) continue;
    walk.s = Math.min(walk.s + ds, track.long);
    walk.aside = clean(walk.aside + da);
    if (!ds) m.speed = 0;
    if (m.speed > 0.01) m.walked += Math.hypot(x - was.x, y - was.y);
    if (!da) m.sway = 0;
    return;
  }
  [m.speed, m.sway, m.met] = [0, 0, met];
}

/** At the end of the line whoever is still beside it steps over to it; true once they are there. */
function stepsIn(now: Walker, track: Track): boolean {
  const { m, dt } = now, walk = m.walk!, aside = toward(walk.aside, 0, 0.5 * SHUFFLES * dt);
  if (aside === walk.aside) return true;
  const [x, y] = placeAt(track, walk.s, aside), met = stand(now, x, y, PERSON.r);
  if (met) [m.met, m.stuck] = [met, m.stuck + dt];
  else walk.aside = aside;
  return false;
}

/** On along the line without turning to it; false when they can't. */
function sidles(now: Walker, track: Track, stop: number): boolean {
  const { m, dt } = now, walk = m.walk!, by = Math.min(0.7 * SHUFFLES * dt, stop - walk.s);
  if (by <= 0) return false;
  const [x, y] = placeAt(track, walk.s + by, walk.aside), met = stand(now, x, y, PERSON.r);
  m.speed = 0;
  if (met) m.met = met;
  else walk.s += by;
  return !met;
}

/** A few steps to the side or back, while they turn to face what they go for. */
function shuffle(now: Walker, track: Track, stop: number, facing: number | null): boolean {
  const { m, dt } = now, walk = m.walk!, rest = Math.min(stop, track.long) - walk.s;
  m.speed = 0;
  does(m, 'stands', dt);
  const { left, hit } = facing === null ? { left: 0, hit: null } : turnsTo(now, facing);
  if (hit) m.met = lifts(now, hit);
  if (rest <= 1e-9) {
    [m.sway, m.stuck] = [0, hit ? m.stuck + dt : m.stuck];
    // A way of next to nothing is behind them, too.
    return left === 0 && track.long - walk.s <= 1e-9;
  }
  m.sway = Math.min(SHUFFLES, m.sway + 1.2 * dt, Math.max(0.05, Math.sqrt(2 * SPEEDS_UP * rest)));
  const by = Math.min(m.sway * dt, rest), [x, y] = placeAt(track, walk.s + by), met = stand(now, x, y, PERSON.r);
  if (met) [m.sway, m.met] = [0, met];
  else walk.s += by;
  m.stuck = met || hit ? m.stuck + dt : 0;
  return false;
}
