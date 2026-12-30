/** What robots run into on the stage that is built, as problems: while it lasts, and for a while after when one of the two is on the move. */
import type { Box3 } from 'three';
import { type Problem, pair } from '../../../core/site/check/problem';
import { freed } from '../../../core/site/edit/copy';
import type { Robots } from '../../../core/site/edit/place';
import { out } from '../../../core/site/frames';
import type { Solid } from '../../../core/site/kind';
import type { Layout } from '../../../core/site/layout';
import { productOf } from '../../../core/site/products/all';
import { aOf } from '../../../core/site/products/words';
import { struckBy } from '../../../core/site/robots/line/units';
import type { Spot } from '../../../core/site/types';
import { type Scrape, roomOf, scrapes } from '../../collision/scenery';
import type { Placed } from '../../collision/stage';
import { acting } from '../../stage/others/parked';
import type { Studio } from '../../studio/studio';

/** One that goes round comes by again: a touch on its way is told for so long, by the clock of the stage (s). */
const KEPT = 8;

interface Touch extends Scrape {
  /** What stood where when it was seen, and the time. */
  where: string;
  seen: number;
  /** The room the robot took up whenever it touched. */
  room: Box3[];
}

/** Every robot as it is drawn. */
export function drawn({ store: { state }, session, bus: { latest }, motion: { clip }, crew, check }: Studio): Placed[] {
  const lead = session && latest?.session === session ? latest : null, does = acting(state);
  const body = (does === 'motion' && lead && clip?.body?.(lead.time)) || null;
  return check.placed([...(lead ? [{ key: state.activeKey, session: lead.session, q: lead.q, body, running: does !== state.mode }] : []), ...crew.poses()]);
}

const solid = (at: Spot, { min, max }: Box3): Solid =>
  ({ part: 'arm', shape: 'box', at: { ...out(at, { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, yaw: 0 }), z: min.z }, size: [max.x - min.x, max.y - min.y, max.z - min.z] });

/** The robots as they stand, these with the room that all of them takes up, arms and all. */
export function roomy(standings: Robots, rooms: Iterable<readonly [key: string, room: readonly Box3[]]>): Robots {
  const all = new Map(standings);
  for (const [key, room] of rooms) {
    const r = all.get(key);
    if (r) all.set(key, { ...r, solids: [...r.solids, ...room.map((box) => solid(r.at, box))] });
  }
  return all;
}

export class Touching {
  private readonly met = new Map<string, Touch>();
  /** What goes by on a line that a robot was in last, and when. */
  private readonly struck = new Map<string, { what: string; seen: number }>();

  constructor(private readonly studio: Studio) {}

  /** Of two that touch the one that was moved `last` is moved out first. */
  problems(last: readonly string[] = []): Problem[] {
    const { site, viewport: { site: view }, store: { state } } = this.studio, { plant } = site, { layout, time } = plant, all = view.shelf.things?.all() ?? [];
    if (!view.visible) return [];
    const robots = drawn(this.studio), base = (key: string) => state.scene.find((r) => r.key === key)?.base, now = new Set<string>();
    const where = ({ robot, id }: Scrape) => JSON.stringify([base(robot), layout.items.get(id)?.item ?? base(id)]);
    for (const s of scrapes(robots, all)) {
      const id = pair('touch', s.robot, s.id), robot = robots.find((r) => r.key === s.robot)!, at = base(s.robot), known = this.met.get(id);
      if (!at) continue;
      const room = roomOf(robot, at), more = known?.where === where(s) && known.room.length === room.length ? known.room : [];
      this.met.set(id, { ...s, where: where(s), seen: time, room: room.map((box, i) => (more[i] ? box.union(more[i]) : box)) });
      now.add(id);
    }
    const goes = ({ robot, id }: Scrape) => robots.some((r) => r.key === robot && r.running) || !!all.find((t) => t.id === id)?.solids.some((s) => s.moves);
    for (const [id, t] of this.met) if (!now.has(id) && (!goes(t) || t.where !== where(t) || time < t.seen || time - t.seen > KEPT)) this.met.delete(id);
    for (const { key } of state.scene) {
      const worker = plant.team.worker(key), unit = worker && struckBy(plant, worker), was = this.struck.get(key);
      if (unit) this.struck.set(key, { what: aOf(productOf(unit.what)), seen: time });
      else if (was && !(worker && time >= was.seen && time - was.seen <= KEPT)) this.struck.delete(key);
    }
    return [...[...this.met].map(([id, t]) => this.problem(id, t, layout, last)), ...[...this.struck].map(([key, { what }]): Problem => ({ id: `touch:${key}`, level: 'wrong', words: [{ id: key }, ` touches ${what}.`] }))];
  }

  private problem(id: string, { robot, id: thing, room }: Touch, layout: Layout, last: readonly string[]): Problem {
    const robots = () => roomy(this.studio.site.standings(), [[robot, room]]);
    return {
      id, level: 'wrong', words: [{ id: robot }, ' touches ', { id: thing }, '.'], label: 'Move it out',
      tries: (last.includes(thing) && !last.includes(robot) ? [thing, robot] : [robot, thing]).map((o) => () => freed(layout, o, robots())),
    };
  }
}
