/** Out of a tight spot to the nearest one where a truck can turn round: to and fro as a driver would, straight or in bends. */
import { flat, out } from '../../frames';
import type { Floor } from '../../people/ways/floor';
import type { Spot } from '../../types';
import { type Known, even, hitIn } from './along';
import type { Berth } from './berth';
import { meetsAt, turnsAt } from './fits';
import type { Leg } from './run';

/** Metres at a time, how round its bends are (1/m), and how many places it looks at before it gives up. */
const STEP = 0.22, BENDS = [0, 1 / 1.3, -1 / 1.3, 1 / 2.6, -1 / 2.6], MOST = 4000;
/** Places so near to each other, and turned so alike, count as one (m, rad). */
const CELL = 0.18, ALIKE = 0.2;
/** Where it stands free it is worth a try to go straight on as far as this at first (m). */
const FREE = 0.6;
/** To go the other way costs as much as so many steps on; and so many ways out are looked at closely. */
const CHANGES = 4, TRIES = 12;

interface Place extends Spot {
  forks: boolean;
  from: Place | null;
}

const legsTo = (last: Place): Leg[] => {
  const all: Place[] = [], legs: Leg[] = [];
  for (let p: Place | null = last; p; p = p.from) all.unshift(p);
  all.slice(1).forEach((p, i) => {
    if (!legs.length || legs[legs.length - 1].forks !== p.forks) legs.push({ line: [[all[i].x, all[i].y]], forks: p.forks });
    legs[legs.length - 1].line.push([p.x, p.y]);
  });
  return legs.map((l) => ({ ...l, line: even(l.line) }));
};

/** The same ways back again. */
export const reversed = (legs: readonly Leg[]): Leg[] => [...legs].reverse().map(({ line, forks }) => ({ line: [...line].reverse(), forks: !forks }));

export interface Out {
  legs: Leg[];
  /** Where it can turn. */
  to: Spot;
}

/** From `at`, the first `straight` metres straight out: its head first, or either way where `both` are open. */
export function outOf(floor: Floor, at: Spot, straight: number, both: boolean, there: Known, berths: readonly Berth[]): Out | null {
  const { others, near } = there, seen = new Set<string>(), cost: Place[][] = [[]];
  const isFree = (p: Spot): boolean => !meetsAt(floor, others, p, berths, near);
  if (both) cost[0].push({ ...at, forks: false, from: null });
  for (const forks of both ? [false, true] : [false]) {
    const far = straight || FREE;
    let place: Place | null = { ...at, forks, from: null };
    for (let s = 0; place && s < far - 1e-6;) {
      const by = Math.min(STEP, far - s), next: Place = { ...out(place, flat(forks ? by : -by)), forks, from: place };
      [place, s] = [isFree(next) ? next : null, s + by];
    }
    if (place) cost[0].push(place);
  }
  for (let c = 0, looked = 0, tries = 0; c < cost.length && looked < MOST; c++) for (const p of cost[c] ?? []) {
    const key = `${Math.round(p.x / CELL)} ${Math.round(p.y / CELL)} ${Math.round(p.yaw / ALIKE)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    looked++;
    if (turnsAt(floor, others, p.x, p.y)) {
      const legs = legsTo(p);
      if (!hitIn(floor, legs, there, berths)) return { legs, to: { x: p.x, y: p.y, yaw: p.yaw } };
      if (++tries === TRIES) return null;
    }
    for (const forks of both || straight > 0 ? [false, true] : [false]) for (const bend of BENDS) {
      const by = forks ? STEP : -STEP, half = out(p, flat(by / 2, 0, (bend * by) / 2)), next: Place = { ...out(half, flat(by / 2, 0, (bend * by) / 2)), forks, from: p };
      if (isFree(next)) (cost[c + 1 + (p.from && p.forks !== forks ? CHANGES : 0)] ??= []).push(next);
    }
  }
  return null;
}
