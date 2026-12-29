/** Finds somebody a way: a few steps where that is enough, a line through the hall, or a detour round whoever stands on it. */
import type { Layout } from '../../layout';
import { type Disc, type Floor, type Point, STANDS, floorOf, roomAt, withMore } from '../ways/floor';
import { evenly, lineOf } from '../ways/line';
import { search } from '../ways/search';
import { placeAt, trackOf } from '../ways/track';
import { cellsShut } from './cells';
import { shutLeaves } from './doors';
import { type Someone, others } from './others/crowd';
import { keepsOff } from './others/keeps';
import { isLow, loadMeets } from './others/meets';
import { AIR, blocksOf } from './shape';
import { type Goal, type Walk, type Walker, roundTo, spotOf } from './walker';

/** A way as short as this is taken in steps, without turning to it (m). */
const STEPS = 0.8;
/** They come back to their line this far on at the soonest and at the latest (m), and find a way longer than the old one by this much too long. */
const BACK = [0.8, 7] as const, LONGER = 5;
/** They go round what they don't get past for so long before they try it again (s), and round a place where they got stuck in such a circle (m). */
export const AVOIDS = 40;
const JAM = 0.45;
/** So many ways are looked at until one is wide enough everywhere. */
const TRIES = 4;

const looked = new WeakMap<Layout, number>();
/** To find a way takes a while: in one step only one of them does, and nobody in the first one on a stage that is new to them, which takes a while as it is. */
export function mayLook({ around: { layout }, time }: Pick<Walker, 'around' | 'time'>): boolean {
  const last = looked.get(layout);
  if (last === time) return false;
  looked.set(layout, time);
  return last !== undefined;
}

export const stands = ({ m, still }: Someone): boolean => (m ? (!m.walk && !m.sway) || m.stuck > 0.5 : still > 0.5);

/** Straight to a place near by, facing what they go for all the time; null where to walk is better. */
export function aStep(now: Walker, goal: Goal): Walk | null {
  const { x, y, yaw } = spotOf(now), floor = floorOf(now.around.layout), dx = goal.x - x, dy = goal.y - y, far = Math.hypot(dx, dy);
  const turn = goal.yaw === null ? 0 : Math.abs(roundTo(yaw, goal.yaw)), away = Math.abs(roundTo(yaw, Math.atan2(dy, dx)));
  if (far > STEPS || turn > 1 || (away < 0.6 && far > 0.3) || jamOf(now).some((b) => Math.hypot(b.x - goal.x, b.y - goal.y) < b.r)) return null;
  if (goal.yaw !== null && turn > 0.05 && !turnsHere(now, goal.yaw)) return null;
  const n = Math.ceil(far / 0.1), clear = Array.from({ length: n + 1 }, (_, i) => roomAt(floor, x + (dx * i) / n, y + (dy * i) / n)).every((room) => room >= STANDS);
  return clear ? { line: evenly([[x, y], [goal.x, goal.y]]), goal, s: 0, aside: 0, steps: true } : null;
}

/** The door they know to be shut. */
const shutFor = (now: Walker): Disc[] => (now.m.shut && now.time < now.m.round && now.around.layout.items.has(now.m.shut) ? shutLeaves(now, now.m.shut) : []);

const walkOn = (floor: Floor, line: Point[], goal: Goal): Walk | null => (trackOf(line, floor).open === Infinity ? { line, goal, s: 0, aside: 0, steps: false } : null);

/** Where somebody got stuck, where they wanted to go, how often that has happened there, and until when they keep it in mind. */
interface Jam {
  at: Point;
  goal: Point;
  times: number;
  until: number;
}

/** For each of them with their hands full, and with nothing in them. When something is moved on the stage they may get through. */
const jams = new WeakMap<Layout, Map<string, Jam>>();
const jamKey = ({ id, m }: Walker): string => `${id} ${m.load !== null}`;

export function getsStuck(now: Walker, at: Point, { x, y }: Goal): void {
  const { m, time, around: { layout } } = now, all = jams.get(layout) ?? new Map<string, Jam>(), key = jamKey(now), was = all.get(key);
  const isSame = !!was && time < was.until && Math.hypot(was.at[0] - at[0], was.at[1] - at[1]) < JAM;
  jams.set(layout, all.set(key, { at, goal: [x, y], times: (isSame ? was.times : m.load ? 1 : 0) + 1, until: time + AVOIDS }));
}

/** At first they just start anew from where they are; with a load, or the next time, they go round that place, and after that they don't go there any more. */
function jamOf(now: Walker): Disc[] {
  const jam = jams.get(now.around.layout)?.get(jamKey(now));
  if (!jam || now.time >= jam.until || jam.times < 2) return [];
  const [x, y] = jam.times > 2 ? jam.goal : jam.at;
  return [{ x, y, r: JAM }];
}

/** Whether what they hold can be turned right where they are, lifted a little if need be. */
function turnsHere(now: Walker, to: number): boolean {
  const { load } = now.m, here = spotOf(now), off = roundTo(here.yaw, to);
  return !load || [0.25, 0.5, 0.75, 1].every((part) => {
    const hit = loadMeets(now, load, here, { ...here, yaw: here.yaw + part * off });
    return !hit || isLow(load, hit);
  });
}

/** A way to the nearest of some places, by way of others if there are any; null when there is none. */
export function find(now: Walker, all: readonly Goal[], via: readonly Point[] = []): Walk | null {
  const floor = floorOf(now.around.layout), { x, y, yaw } = spotOf(now), there = [...blocksOf(others(now).filter((o) => o.what !== 'person' && stands(o)), now.m.load, AIR), ...shutFor(now), ...keepsOff(now)], gaps = [...jamOf(now), ...cellsShut(now)], shut: Point[] = [], legs: Point[][] = [];
  const fits = (u: number, v: number) => roomAt(floor, u, v) > STANDS - 1e-3, goals = all.filter((g) => fits(g.x, g.y));
  let at: Point = [x, y];
  for (const next of via) if (fits(...next)) {
    const leg = search(floor, at, [{ x: next[0], y: next[1] }], { blocks: [...there, ...gaps] });
    if (!leg) continue;
    legs.push(leg.points);
    at = next;
  }
  const blocks = [...there, ...gaps], isOn = (g: Goal) => blocks.some((b) => Math.hypot(b.x - g.x, b.y - g.y) < b.r);
  for (let tries = 0; tries < TRIES; tries++) {
    const round = search(floor, at, goals, { blocks, shut });
    // Whoever stands on the only way there is walked up to and waited for, but not who stands right where they want to be.
    const last = round ?? (there.length && !goals.every(isOn) ? search(floor, at, goals, { blocks: gaps, shut }) : null);
    if (!last) return null;
    const goal = goals[last.goal], ends = { ...(now.m.speed > 0.3 && { from: yaw }), ...(goal.yaw !== null && { to: goal.yaw, straight: goal.straight ?? 0 }) };
    const line = lineOf(withMore(floor, round ? blocks : gaps), [...legs, last.points], ends), track = trackOf(line, floor);
    if (track.open === Infinity) return { line, goal, s: 0, aside: 0, steps: false };
    // The line they would walk isn't quite the one that was found.
    shut.push(placeAt(track, track.open));
  }
  // With its corners rounded no line fits through there, but the way itself does.
  const plain = search(floor, at, goals, { blocks });
  return plain && walkOn(floor, evenly([...legs.flat(), ...plain.points].filter((p, i, points) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-6)), goals[plain.goal]);
}

/** Whether a way leads through the leaves of a door. */
export const leadsPast = (now: Walker, { line }: Walk, item: string): boolean => shutLeaves(now, item).some((b) => line.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < b.r - 0.05));

/** Round everyone who stands in the way and back to their own line; null when that can't be done, or only by a long way round. */
export function detour(now: Walker): Walk | null {
  const { m, around: { layout } } = now, walk = m.walk!, floor = floorOf(layout), track = trackOf(walk.line, floor), { x, y } = spotOf(now), left = track.long - walk.s;
  const blocks = [...blocksOf(others(now).filter(stands), m.load, AIR), ...cellsShut(now)], goals: (Goal & { s: number })[] = [];
  const offer = (s: number) => {
    const [u, v] = placeAt(track, s);
    if (blocks.every((b) => Math.hypot(b.x - u, b.y - v) > b.r)) goals.push({ x: u, y: v, yaw: null, more: track.long - s, s });
  };
  for (let s = walk.s + BACK[0]; s < Math.min(walk.s + BACK[1], track.long - 0.3); s += 0.5) offer(s);
  offer(track.long);
  const found = goals.length ? search(floor, [x, y], goals, { blocks, most: left + LONGER }) : null;
  if (!found) return null;
  const { s } = goals[found.goal], rest = walk.line.slice(Math.ceil(s / (track.pace || 1) + 0.01)), { goal } = walk;
  const legs = rest.length ? [found.points, [placeAt(track, s), ...rest]] : [found.points];
  return walkOn(floor, lineOf(withMore(floor, blocks), legs, goal.yaw === null ? {} : { to: goal.yaw, straight: goal.straight ?? 0 }), goal);
}
