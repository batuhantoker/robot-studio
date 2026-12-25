/** A ready-made stage as it opens: robots stand where they touch nothing, and it is in the middle of its work. */
import { matMul, matVec, rodrigues } from '../../core/math/linear/mat3';
import { sub } from '../../core/math/linear/vec';
import { turned } from '../../core/site/frames';
import { type Thing, Things } from '../../core/site/run/things';
import type { Placement, Site, Spot } from '../../core/site/types';
import { scrapes } from '../collision/scenery';
import type { Placed } from '../collision/stage';
import type { Studio } from '../studio/studio';
import { drawn } from './problems/touching';

/** So much of its work is behind it (s), or as much as can be done in a moment (ms). */
const BEHIND = 180, MOMENT = 300;
/** Ways to stand at a place, the first where nothing is in the way (rad). */
const TURNS = [0, Math.PI, Math.PI / 2, -Math.PI / 2];

/** A robot that stands at `from` as it would at `to`. */
function moved(robot: Placed, from: Spot, to: Spot): Placed {
  const { R, p } = robot.at, turn = rodrigues([0, 0, 1], to.yaw - from.yaw), [x, y, z] = matVec(turn, sub(p, [from.x, from.y, 0]));
  return { ...robot, at: { R: matMul(turn, R), p: [x + to.x, y + to.y, z] } };
}

/** Each at the first place that is left where it touches nothing, turned round if need be; without one, where it touches the least. */
export function settled(robots: readonly Placement[], there: readonly Placed[], places: readonly Spot[], things: readonly Thing[]): Placement[] {
  const left = [...places];
  return robots.map((r) => {
    const robot = there.find((o) => o.key === r.key), touches = (at: Spot) => (robot ? scrapes([moved(robot, r.at, at)], things).length : 0);
    let best: { spot: Spot; at: Spot } | null = null, least = Infinity;
    for (const spot of left) for (const turn of TURNS) {
      const at = { ...spot, yaw: turned(spot.yaw + turn) }, n = least && touches(at);
      if (n < least) [best, least] = [{ spot, at }, n];
    }
    if (!best) return r;
    left.splice(left.indexOf(best.spot), 1);
    return { ...r, at: best.at };
  });
}

export function startSite(studio: Studio, site: Site): void {
  const { site: desk, store } = studio, places = (site.robots ?? []).map((r) => r.at);
  desk.open(site);
  const { site: now, surroundings } = store.state;
  desk.open({ ...now, robots: settled(now.robots ?? [], drawn(studio), places, new Things(desk.plant).all()) });
  if (!surroundings.motion) store.set({ surroundings: { ...surroundings, motion: true } });
  // People walk round the robots where they stand now.
  desk.tick(0, 0);
  const until = performance.now() + MOMENT;
  for (let t = 0; t < BEHIND && performance.now() < until; t++) desk.plant.advance(1);
}
