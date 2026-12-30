/** Where the conveyor of a robot has to stand for it to take its panels off, and the nozzle for their glue. */
import { out } from '../../../frames';
import { type Placed, layout as laidOut } from '../../../layout';
import { needsGlue } from '../../../line/crafts/glue';
import type { Site, Spot } from '../../../types';
import { nozzleBy } from '../../line/fit/glued';
import type { Grasp } from '../../line/fit/grasps';
import { frameOf } from '../../moves/held';
import { gluable, takable } from './can';
import { round } from './near';
import type { Room } from './room';
import type { Scene, Stood } from './scene';
import { type Hand, type Setup, setUp } from './setup';

/** So far round where it is a conveyor is tried, in such steps (m). */
const BY = 0.9, STEP = 0.15;
/** A nozzle is tried so far in and out from the robot and up and down (m), round it and turned to it by so much (rad), so many of these at the most: one of them alone first. */
const OUT = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9], UP = [0, 0.2, -0.2, 0.4, -0.4], ROUND = [0, 0.35, -0.35, 0.7, -0.7], TURNS = [0, 0.4, -0.4], MOST = 40;
const NOZZLES = OUT.flatMap((x) => UP.flatMap((up) => ROUND.flatMap((by) => TURNS.map((turn) => { const all = [x, up, by, turn].map(Math.abs); return { x, up, by, turn, far: all.reduce((n, v) => n + v + Number(v > 0), 0) }; })))).sort((a, b) => a.far - b.far);

/** A panel that it can put on, and the ways to hold it for that. */
export interface Panel {
  what: string;
  grasps: readonly Grasp[];
}

export interface Tried {
  setup: Setup;
  panels: readonly Panel[];
}

export const countOf = (panels: readonly Panel[]): number => panels.filter((p) => p.grasps.length).length;
const having = ({ things, ...setup }: Setup, id: string, moved: Setup['things'][string]): Setup => ({ ...setup, things: { ...things, [id]: moved } });

/** The panels that it gets off its conveyor there. */
function taken(there: Stood, { item, kind, it }: Placed, panels: readonly Panel[]): Panel[] {
  const hung = new Map(kind.brings!(it).map(({ what, at }) => [what, frameOf(out(item.at, at))]));
  return panels.map(({ what, grasps }) => ({ what, grasps: grasps.length ? takable(there, what, hung.get(what)!, grasps) : [] }));
}

/** With its conveyor at the nearest place from where it gets the most of them. */
export function withConveyor(scene: Scene, site: Site, hand: Hand, room: Room, from: string, { setup, panels }: Tried): Tried | null {
  const { at } = setup.things[from] ?? {}, want = countOf(panels);
  let best: Tried | null = null;
  if (!at) { const now = setUp(site, hand.key, setup), there = scene.stood(now, hand); return { setup, panels: taken(there, laidOut(now).items.get(from)!, panels) }; }
  for (const { x, y } of round({ x: [-BY, BY], y: [-BY, BY] }, STEP)) {
    const next = having(setup, from, { at: { ...at, x: at.x + x, y: at.y + y } }), now = setUp(site, hand.key, next);
    if (!room.takes(now, from, setup)) continue;
    const got = taken(scene.stood(now, hand), laidOut(now).items.get(from)!, panels);
    if (!best || countOf(got) > countOf(best.panels)) best = { setup: next, panels: got };
    if (countOf(best.panels) === want) break;
  }
  return best;
}

/** Turned round a robot by so much, further out and turned to it by so much. */
const about = (foot: Spot, { x, y, yaw }: Spot, by: number, further: number, turn: number): Spot => {
  const off = Math.hypot(x - foot.x, y - foot.y), dir = Math.atan2(y - foot.y, x - foot.x) + by;
  return { x: foot.x + (off + further) * Math.cos(dir), y: foot.y + (off + further) * Math.sin(dir), yaw: yaw + by + turn };
};

/** With its nozzle at the nearest place past which it gets the most of those that need glue. */
export function withNozzle(scene: Scene, site: Site, hand: Hand, room: Room, nozzle: string | undefined, far: number, { setup, panels }: Tried): Tried {
  const glued = panels.filter((p) => needsGlue(p.what) && p.grasps.length), sure = panels.filter((p) => !glued.includes(p));
  if (!glued.length) return { setup, panels };
  const past = (now: Site): Panel[] => { const there = scene.stood(now, hand), { x, y } = setup.at, tip = nozzleBy(there.layout, [x, y, 0], far); return glued.map((p) => ({ ...p, grasps: gluable(there, p.what, tip, p.grasps) })); };
  const moved = nozzle && setup.things[nozzle];
  if (!moved) return { setup, panels: [...sure, ...past(setUp(site, hand.key, setup))] };
  const high = Number(moved.set?.height);
  let best: Tried = { setup, panels: [...sure, ...glued.map((p) => ({ ...p, grasps: [] }))] }, n = 0;
  for (const { x, up, by, turn } of NOZZLES) {
    if (n === MOST) break;
    const next = having(setup, nozzle, { at: about(setup.at, moved.at, by, x, turn), set: { ...moved.set, height: +(high + up).toFixed(2) } }), now = setUp(site, hand.key, next);
    if (!room.takes(now, nozzle, setup)) continue;
    n++;
    const got = [...sure, ...past(now)];
    if (countOf(got) > countOf(best.panels)) best = { setup: next, panels: got };
    if (countOf(best.panels) === countOf(panels)) break;
  }
  return best;
}
