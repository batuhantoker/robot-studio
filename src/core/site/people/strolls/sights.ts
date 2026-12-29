/** What there is to see on a stage for somebody who walks about, and from where they look at it: out of the way of those who work there. */
import { rng, uniform } from '../../../math/random/rng';
import { turned } from '../../frames';
import type { Layout, Placed } from '../../layout';
import { topOf } from '../../solids';
import type { Spot } from '../../types';
import { standsOf } from '../jobs/stands';
import { behind, roomFor } from '../jobs/wait';
import { isInside } from '../walk/cells';
import type { Someone } from '../walk/others/crowd';
import { armsOn, workOn } from '../walk/others/keeps';
import { type Goal, spotOf } from '../walk/walker';
import { type Floor, WISH, floorOf, fromSolid, itemsNear, roomAt } from '../ways/floor';
import { isJoined } from '../ways/grid';
import type { Me } from './stroller';

/** One thing, robot or '' for no more than a walk, and a place to see it from. */
export interface Sight {
  id: string;
  at: Goal & Spot;
}

/** They think of so many at the most and go to the nearest, or of only one, so that what is far away has its turn too; and so many places on the floor they look at for a free one. */
const CHOICE = 3, TRIES = 12;
/** So far from a robot they stay, and watch it from so far, or from further off where a fence keeps them away, with so much room round them (m). */
const CLEAR = 2.2, WATCH = [[2.5, 3.2], [4.2, 5.2, 6.2]], NEED = 0.36;
/** What is higher than this is looked at and not over (m), unless one can see through it. */
const EYES = 1.6, OPEN = ['fence', 'curtain'];
/** From where they look at a thing, seen from somebody who works there: 0.45 m behind them or more, and beside them. */
const BEHIND = [[-1.2, 0], [-1.2, 0.6], [-1.2, -0.6], [-0.7, 1.1], [-0.7, -1.1], [-0.45, 0.95], [-0.45, -0.95], [-1.7, 0], [-1.7, 0.7], [-1.7, -0.7]] as const, NEAR = 1.9;
/** So much room those need who turn there with something in their hands (m). */
const TURNS = 1.15;
/** On an empty stage they walk no further than this from where they were put (m). */
const ROUND = 5;

const seedOf = (id: string): number => [...id].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0), 7);

/** Whether nothing stands between two places that is as high as somebody's eyes. */
function isSeen(layout: Layout, floor: Floor, a: Pick<Spot, 'x' | 'y'>, b: Pick<Spot, 'x' | 'y'>): boolean {
  const long = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(long / 0.2);
  for (let i = 1; i < n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n;
    for (const id of itemsNear(floor, x, y)) {
      const { kind, solids } = layout.items.get(id)!;
      if (!OPEN.includes(kind.id) && solids.some((s) => s.at.z < EYES && topOf(s) > EYES && fromSolid(s, x, y) <= 0)) return false;
    }
  }
  return true;
}

const far = (a: Pick<Spot, 'x' | 'y'>, b: Pick<Spot, 'x' | 'y'>): number => Math.hypot(b.x - a.x, b.y - a.y);

/** Where they get to, and nobody has to get round them: not in a cell, nor near a robot or where somebody works. */
const isOut = (now: Me, arms: readonly Someone[], at: Spot): boolean => {
  const { layout } = now.around;
  return !isInside(layout, at) && arms.every((a) => far(at, a) > CLEAR) && workOn(layout).every((s) => far(at, s) > TURNS) && isJoined(floorOf(layout), spotOf(now), at);
};

/** Round a robot, looking at it. */
function roundArm(now: Me, { x, y }: Pick<Spot, 'x' | 'y'>, fits: (at: Spot) => boolean): Sight['at'][] {
  const { layout } = now.around, floor = floorOf(layout);
  for (const rings of WATCH) {
    const all = rings.flatMap((r) => Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return { x: x + r * Math.cos(a), y: y + r * Math.sin(a), yaw: turned(a + Math.PI), more: r };
    })).filter((at) => roomFor(now, at) >= NEED && isSeen(layout, floor, at, { x, y }) && fits(at));
    if (all.length) return all;
  }
  return [];
}

/** Behind those who work at a thing, on the same side of every wall. */
function behindOf(now: Me, thing: Placed): Sight['at'][] {
  const { layout } = now.around, floor = floorOf(layout), stands = standsOf(thing);
  return behind(now, thing, BEHIND).filter((at) => stands.some((s) => far(at, s) < NEAR && isSeen(layout, floor, at, s)));
}

/** Anywhere on the floor between all that stands there; nearer by each time they got nowhere. */
function anywhere(now: Me, next: () => number): Sight['at'][] {
  const floor = floorOf(now.around.layout), { m: { fails }, at } = now, here = spotOf(now), by = ROUND / 2 ** fails;
  const span = (i: 0 | 1, k: 'x' | 'y'): [number, number] => {
    const [low, high] = floor.high[i] - floor.low[i] > 2 * ROUND ? [floor.low[i], floor.high[i]] : [at[k] - ROUND, at[k] + ROUND];
    return fails ? [Math.max(low, here[k] - by), Math.min(high, here[k] + by)] : [low, high];
  };
  return Array.from({ length: TRIES }, () => ({ x: uniform(next, ...span(0, 'x')), y: uniform(next, ...span(1, 'y')), yaw: uniform(next, -Math.PI, Math.PI) }))
    .filter(({ x, y }) => roomAt(floor, x, y) >= WISH);
}

/** What they might go to see next, by a sequence of their own, so that nobody else's luck hangs on where they walk. */
export function sightsFor(now: Me): Sight[] {
  const { id, m: { seen, picks }, around: { layout } } = now, arms = armsOn(now), next = rng(seedOf(id) + picks);
  const things = [...layout.items.values()].filter((p) => p.kind.group !== 'people' && standsOf(p).length).map((p) => p.item.id), all = [...things, ...arms.map((a) => a.id), ''], anew = all.filter((a) => !seen.includes(a));
  // First what they haven't seen for a while, and then what they have, the oldest first; what they come from only where there is nothing else.
  const order = [...anew.map((a) => ({ a, by: next() })).sort((o, p) => o.by - p.by).map(({ a }) => a), ...seen.filter((a) => all.includes(a))], found: Sight[][] = [];
  const many = 1 + Math.floor(next() * CHOICE), fits = (at: Spot) => isOut(now, arms, at);
  for (const to of order) {
    if (found.length && to === seen.at(-1)) break;
    const arm = arms.find((a) => a.id === to), thing = layout.items.get(to), spots = arm ? roundArm(now, arm, fits) : thing ? behindOf(now, thing).filter(fits) : anywhere(now, next).filter(fits).slice(0, 1);
    if (spots.length && found.push(spots.map((at) => ({ id: to, at }))) === many) break;
  }
  return found.flat();
}
