/** Where on a stage a robot does its job best: of the places that are found for it, the one where it gets the most done. */
import { rodrigues } from '../../../core/math/linear/mat3';
import { type Fit, find } from '../../../core/site/robots/spot/find';
import { Floor } from '../../../core/site/robots/spot/floor';
import type { Place } from '../../../core/site/robots/spot/look';
import { type Need, needsOf } from '../../../core/site/robots/spot/needs';
import { Plant } from '../../../core/site/run/plant';
import type { Placement, Site } from '../../../core/site/types';
import { boltedAt } from '../../../scene/viewport/stand';
import type { Catalog } from '../../library/catalog';
import type { RobotSession } from '../../robots/session';
import { raise } from '../../robots/stand';
import { bodyOf } from '../robots';
import { handOf } from '../work/hand';
import { loaded, manned, opened } from './open';

/** So long it is tried at a place to see how quick it is there, and so long at the best one, until a pallet is full, to see that it gets on. By then something has to be done (s). */
const TRY = 300, PROOF = 900, BEGINS = 120;
/** The best of so many places is taken, of no more than so many that are tried. */
const SOME = 4, TRIES = 12;
/** An arm that is at work all the time counts as so much slower than one that has little to do. The next good is overdue after so many times the usual wait; and a place is good enough that is no more than so much slower than the next best was. */
const BUSY = 0.2, OVERDUE = 1.5, SLACK = 0.1;

/** The same stage with one robot at another place. */
export const movedTo = (site: Site, key: string, { at, stand }: Place): Site =>
  ({ ...site, robots: site.robots!.map((r): Placement => (r.key === key ? { ...r, at, set: { ...r.set, stand } } : r)) });

/** What the job of the robot at the place `key` asks for, whoever does it. */
export function jobOn(site: Site, key: string): Need[] {
  const plant = new Plant(site);
  plant.robots = (site.robots ?? []).map((r) => bodyOf(r.key, null, r.at));
  return needsOf(plant, key);
}

/** The places that look good for it, one after the other; at the end, why there was none. */
function* found(site: Site, key: string, sessions: ReadonlyMap<string, RobotSession>, needs: readonly Need[]): Generator<Fit, string> {
  const { at, set } = site.robots!.find((r) => r.key === key)!, session = sessions.get(key)!, { assembly } = session, plant = new Plant(site);
  raise(session, 0);
  const up = -assembly.floorZ, hand = handOf(session, { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, up] });
  if (typeof hand === 'string') return hand;
  const { arm } = hand, others = site.robots!.filter((r) => r.key !== key).map((r) => bodyOf(r.key, sessions.get(r.key), r.at));
  const floor = new Floor(plant.layout, new Map(others.map(({ id, x, y, solids = [] }) => [id, { at: { x, y, yaw: 0 }, solids }])), at, new Set([set?.from, set?.at, set?.to].map(String)));
  return yield* find(plant, { arm, foot: boltedAt(assembly), up, bolted: session.base === 'fixed' }, needs, floor, { at, stand: Number(set?.stand ?? 0) }, (to) => {
    raise(session, to.stand);
    arm.base = { R: rodrigues([0, 0, 1], to.at.yaw), p: [to.at.x, to.at.y, -assembly.floorZ] };
    plant.robots = [...others, bodyOf(key, session, to.at)];
  });
}

/** How quick it is there, in the middle of what the stage does: seconds from one good to the next, and some for being busy. A text says why it doesn't get on. */
async function pace(site: Site, key: string, catalog: Catalog | null, there: ReadonlyMap<string, RobotSession>, seconds: number): Promise<number | string> {
  const { plant, plant: { team, tally } } = await opened(site, catalog, { there }), { parts } = tally.of(key);
  let did = 0, last = 0;
  for (let t = 1; t <= seconds; t++) {
    plant.advance(1);
    const { state, passing, text = '' } = team.says(key) ?? {}, now = tally.of(key).parts - parts;
    if (now > did) [did, last] = [now, t];
    if ((state === 'blocked' && passing) || (t >= BEGINS && !did)) return text;
  }
  const every = last / did, isLate = seconds - last > OVERDUE * every;
  return (isLate ? seconds / (did + 1) : every) * (1 + BUSY * tally.of(key, TRY).works);
}

/** `goes` says how quick it is at a place that has been found, or why it doesn't get on there. */
async function bestOf(all: Generator<Fit, string>, goes: (place: Place, seconds: number) => Promise<number | string>): Promise<Place | string> {
  const good: { place: Place; is: number }[] = [], whys: string[] = [];
  for (let i = 0; i < TRIES && good.length < SOME; i++) {
    const next = all.next(), is = next.done ? next.value : await goes(next.value, TRY);
    if (typeof is === 'string') whys.push(is);
    else good.push({ place: next.value as Place, is });
    if (next.done) break;
  }
  let best: { place: Place; is: number } | null = null;
  for (const { place, is: was } of good.sort((a, b) => a.is - b.is)) {
    if (best && best.is < was * (1 + SLACK)) break;
    const is = await goes(place, PROOF);
    if (typeof is === 'string') whys.push(is);
    else if (!best || is < best.is) best = { place, is };
  }
  return best?.place ?? whys.find(Boolean) ?? 'Finds nothing to do';
}

/** `needs` are the same for whatever robot does the job. A text says why there is no place for it. */
export async function spotFor(sent: Site, key: string, catalog: Catalog | null, needs = jobOn(sent, key)): Promise<Place | string> {
  const came = manned(sent, catalog), { site } = came;
  if (!needs.length) return 'Has nothing to do there';
  const sessions = await loaded(came, catalog);
  try {
    return await bestOf(found(site, key, sessions, needs), (place, seconds) => pace(movedTo(site, key, place), key, catalog, sessions, seconds));
  } finally {
    sessions.forEach((s) => s.dispose());
  }
}
