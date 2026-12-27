/** A ready-made stage as it opens: with the robots that work there, and in the middle of its work. Where the library lacks one, those that are there stand where they touch nothing. */
import { matMul, matVec, rodrigues } from '../../core/math/linear/mat3';
import { sub } from '../../core/math/linear/vec';
import { turned } from '../../core/site/frames';
import { FEW } from '../../core/site/run/counts/tally';
import { type Thing, Things } from '../../core/site/run/things';
import type { Placement, Site, Spot } from '../../core/site/types';
import { scrapes } from '../collision/scenery';
import type { Placed } from '../collision/stage';
import { fitTool } from '../library/edit/tools';
import { fittedTool } from '../robots/tools/fitted';
import type { Studio } from '../studio/studio';
import { received } from './link/sharing';
import { drawn } from './problems/touching';

/** So much of its work is behind a stage that opens (s). */
export const BEHIND = 180;
/** Here it is as much as can be done in a moment, which is longer while too few have gone out to count by (ms). */
const MOMENT = 300, LONGER = 1000;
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
  const { site: desk, store } = studio, { surroundings, library } = store.state, { site: own, tools, missing } = received(site, library, null);
  const robots = own.robots ?? [], work = robots.filter((r) => r.entry), places = robots.filter((r) => !r.entry);
  if (work.length && !missing) {
    for (const [arm, tool] of tools) if (fittedTool(arm) !== tool) fitTool(store, store.state.library.find((e) => e.catalogId === arm)!, tool);
    desk.open({ ...own, robots: work });
  } else {
    desk.open({ ...own, robots: places });
    const { site: now } = store.state;
    desk.open({ ...now, robots: settled(now.robots ?? [], drawn(studio), places.map((r) => r.at), new Things(desk.plant).all()) });
  }
  if (!surroundings.motion) store.set({ surroundings: { ...surroundings, motion: true } });
  // People walk round the robots where they stand now.
  desk.goesOn(0, 0);
  const { plant } = desk, began = performance.now(), hasTime = () => performance.now() - began < (plant.tally.went < FEW ? LONGER : MOMENT);
  plant.team.standsIn(() => { for (let t = 0; t < BEHIND && hasTime(); t++) plant.advance(1); });
  plant.team.findsWork();
}

/** A stage that was opened doesn't let its robots wait for the first goods: once they have come, it goes on to where these are there. */
export function bindArrival({ store, site }: Studio): void {
  let last = '';
  site.watch(() => {
    const { mode, scene, surroundings: { motion }, site: { id } } = store.state, { plant: { team } } = site;
    if (id === last || mode !== 'stage' || !motion || scene.some((r) => team.jobOf(r.key) && !team.says(r.key))) return;
    last = id;
    team.findsWork();
  }, 60);
}
