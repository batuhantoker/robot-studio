/** Where on a stage a robot does its job best: of the places that are found for it, the one where it gets the most done. */
import { layout } from '../../../core/site/layout';
import { nameOf } from '../../../core/site/people/jobs/words';
import { hasJob } from '../../../core/site/robots/fields';
import { type Fit as FitOver, type Mate, findOver } from '../../../core/site/robots/spot/cover/find';
import { type Fit, find } from '../../../core/site/robots/spot/find';
import { Floor } from '../../../core/site/robots/spot/floor';
import type { Place } from '../../../core/site/robots/spot/look';
import { type Need, needsOf } from '../../../core/site/robots/spot/needs';
import { Plant } from '../../../core/site/run/plant';
import { finishOf } from '../../../core/site/surface/finishes';
import { type HeldPart, partOn } from '../../../core/site/surface/held';
import type { Wears } from '../../../core/site/surface/tools';
import type { Placement, Site } from '../../../core/site/types';
import { boltedAt } from '../../../scene/viewport/stand';
import type { RobotSession } from '../../robots/session';
import { bodyOf } from '../robots';
import { handOf } from '../work/hand';
import { stood } from './crew';
import { type Shelf, loaded, manned, opened, wornIn } from './open';
import { bestOver, donePart } from './part';

/** So long it is tried at a place to see how quick it is there, and so long at the best one, until a pallet is full, to see that it gets on. By then something has to be done (s). */
const TRY = 300, PROOF = 900, BEGINS = 120;
/** The best of so many places is taken, of no more than so many that are tried. */
const SOME = 4, TRIES = 12;
/** An arm that is at work all the time counts as so much slower than one that has little to do. The next good is overdue after so many times the usual wait; and a place is good enough that is no more than so much slower than the next best was. */
const BUSY = 0.2, OVERDUE = 1.5, SLACK = 0.1;

/** The same stage with one robot at another place. */
export const movedTo = (site: Site, key: string, { at, stand }: Place): Site =>
  ({ ...site, robots: site.robots!.map((r): Placement => (r.key === key ? { ...r, at, set: { ...r.set, stand } } : r)) });

const speedOf = ({ robots = [] }: Site, key: string): number => Number(robots.find((r) => r.key === key)?.set?.speed ?? 100) / 100;

/** What the job of the robot at the place `key` asks for, whoever does it. */
export function jobOn(site: Site, key: string): Need[] {
  const plant = new Plant(site);
  plant.robots = (site.robots ?? []).filter((r) => r.entry).map((r) => bodyOf(r.key, null, r.at));
  return needsOf(plant, key);
}

/** The robot at the place `key`, to be put at one place after another; a text where it can't do anything. */
function moving(site: Site, key: string, sessions: ReadonlyMap<string, RobotSession>) {
  const { at, set } = site.robots!.find((r) => r.key === key)!, session = sessions.get(key)!, { assembly } = session, plant = new Plant(site), base = stood(session, at, 0), hand = handOf(session, base);
  if (typeof hand === 'string') return hand;
  const { arm } = hand, others = site.robots!.filter((r) => r.key !== key).map((r) => bodyOf(r.key, sessions.get(r.key), r.at)), given: Place = { at, stand: Number(set?.stand ?? 0) };
  const floor = new Floor(plant.layout, new Map(others.map(({ id, x, y, solids = [] }) => [id, { at: { x, y, yaw: 0 }, solids }])), at, new Set([set?.from, set?.at, set?.to, set?.on].map(String)));
  plant.robots = others;
  return {
    plant, floor, given, seeker: { arm, foot: boltedAt(assembly), up: base.p[2], bolted: session.base === 'fixed' },
    goes(to: Place) {
      arm.base = stood(session, to.at, to.stand);
      plant.robots = [...others, bodyOf(key, session, to.at)];
    },
  };
}

/** The places that look good for it, one after the other; at the end, why there was none. */
function* found(site: Site, key: string, sessions: ReadonlyMap<string, RobotSession>, needs: readonly Need[]): Generator<Fit, string> {
  const its = moving(site, key, sessions);
  if (typeof its === 'string') return its;
  const { plant, seeker, floor, given, goes } = its;
  return yield* find(plant, seeker, needs, floor, given, goes);
}

/** The same for one that goes all over a part, with all who work round it. */
function* foundOver(site: Site, key: string, sessions: ReadonlyMap<string, RobotSession>, { id, ...held }: HeldPart): Generator<FitOver, string> {
  const its = moving(site, key, sessions);
  if (typeof its === 'string') return its;
  const { plant, seeker, seeker: { arm }, floor, given, goes } = its, finish = finishOf(arm.covers!, speedOf(site, key));
  const mates = site.robots!.flatMap((r): Mate[] => {
    const session = r.key !== key && hasJob(r.set) && sessions.get(r.key), hand = session && handOf(session, stood(session, r.at, Number(r.set?.stand ?? 0)));
    return hand && typeof hand !== 'string' ? [{ arm: hand.arm, finish: r.set?.on === id && hand.arm.covers ? finishOf(hand.arm.covers, speedOf(site, r.key)) : null }] : [];
  });
  return yield* findOver(plant, seeker, { ...held, finish, mates }, floor, given, nameOf(plant.layout, id), goes);
}

/** How quick it is there, in the middle of what the stage does: seconds from one good to the next, and some for being busy. A text says why it doesn't get on. */
async function pace(site: Site, key: string, shelf: Shelf | null, there: ReadonlyMap<string, RobotSession>, seconds: number): Promise<number | string> {
  const { plant, plant: { team, tally } } = await opened(site, shelf, { there, only: key }), { parts } = tally.of(key);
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

/** What it goes all over a part with, and that; null for one with another job. */
export function overOn(site: Site, key: string, wears: Wears | null): HeldPart | null {
  return wears && 'wide' in wears ? partOn(layout(site), site.robots!.find((r) => r.key === key)!.set?.on) : null;
}

/** `needs` are the same for whatever robot does the job. A text says why there is no place for it. */
export async function spotFor(sent: Site, key: string, shelf: Shelf | null, needs?: readonly Need[]): Promise<Place | string> {
  const came = manned(sent, shelf), { site } = came, over = overOn(site, key, wornIn(came)(key)), asks = over ? [] : needs ?? jobOn(site, key);
  if (!over && !asks.length) return 'Has nothing to do there';
  const sessions = await loaded(came, shelf);
  try {
    if (!over) return await bestOf(found(site, key, sessions, asks), (place, seconds) => pace(movedTo(site, key, place), key, shelf, sessions, seconds));
    const isAlone = site.robots!.every((r) => r.key === key || r.set?.on !== over.id);
    return await bestOver(foundOver(site, key, sessions, over), isAlone, async (place) => donePart((await opened(movedTo(sent, key, place), shelf, { there: sessions, behind: 0 })).plant, key));
  } finally {
    sessions.forEach((s) => s.dispose());
  }
}
