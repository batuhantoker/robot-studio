/** Places for a robot to go all over a part from: where the most of it gets done, the quickest first. */
import type { Plant } from '../../../run/plant';
import type { Finish } from '../../../surface/finishes';
import type { Patch } from '../../../surface/patch';
import { type Rows, rowsOf } from '../../../surface/rows';
import type { Spot } from '../../../types';
import type { Arm, Stop } from '../../arm/types';
import { Over } from '../../cover/over';
import { Side } from '../../cover/side';
import { Planner } from '../../work/planner';
import { Yields, roomAt } from '../../work/room';
import type { Floor } from '../floor';
import type { Place, Seeker } from '../look';
import { placesOver } from './look';

/** Somebody else at work near it, and what they do to the same part, if anything. */
export interface Mate {
  arm: Arm;
  finish: Finish | null;
}

/** A part where it is held, and what is done to it. */
export interface Part {
  patch: Patch;
  at: Spot;
  finish: Finish;
  mates: readonly Mate[];
}

export interface Fit extends Place {
  /** The share of the part that gets done, of all that is done to it, and how long that takes (s). */
  gets: number;
  takes: number;
}

/** So many places are looked at closely, none nearer than this to another (m). */
const TRIES = 8, APART = 0.2;
/** At first a few rows stand for all, so far from each other, with places so far apart (m). */
const ROWS = 0.2, PLACES = 0.15;
/** A joint that turns further than this from one of them to the next has jumped (rad). That is as bad as so much less of the part, and what others get to as well is worth so much. */
const JUMP = 1, JUMPS = 0.01, SHARED = 0.1;
/** From the end of a stretch to the next one it takes about so long (s). A lower stand is better: a metre is as bad as so much more of the time. */
const TURNS = 3, LOW = 0.05;

const few = (patch: Patch, finish: Finish): Rows => rowsOf(patch, { ...finish, apart: Math.max(finish.apart, ROWS) }, PLACES);
/** Where an arm can make room for others, but not behind a part that it works on. */
function yieldsOf(plant: Plant, arm: Arm, { patch, at }: Part, finish: Finish | null): Yields {
  const { asides } = new Planner(plant, arm), side = finish && new Side(arm, patch, at, finish);
  return new Yields(asides.filter((s) => side?.isBefore(s.out[0]) !== false).map((s) => roomAt(arm, s.out[0], null)));
}

/** All of a part that an arm gets to from where it stands now, while the others make room for it. */
function workedOut(plant: Plant, arm: Arm, finish: Finish, { patch, at }: Part, others: readonly Yields[], rows?: Rows): Over {
  const planner = new Planner(plant, arm), over = new Over(arm, patch, at, finish, (poses) => {
    const isClear = planner.isClear(poses, { gap: arm.grip.max }), way = isClear && others.length ? poses.map((q) => roomAt(arm, q, null)) : [];
    return isClear && others.every((o) => o.isOpen(way));
  }, rows);
  while (!over.course.isReady) over.course.goesOn();
  return over;
}

/** The share of its dots that one of them gets to; they all do the same. */
function reached([{ course, course: { rows: { us, vs, of } } }, ...others]: readonly Over[]): number {
  const gets = vs.flatMap((v, k) => us.map((u, i) => !!course.pose(i + k * us.length) || others.some((o) => o.far(u, v) < Infinity)));
  return of.reduce((sum, at) => sum + Number(gets[at]), 0) / of.length;
}

function jumps({ course, course: { rows: { us, vs } } }: Over): number {
  let n = 0;
  for (let at = 0; at < us.length * vs.length; at++) {
    const [p, q] = [at % us.length ? course.pose(at - 1) : null, course.pose(at)];
    if (p && q && p.some((v, k) => Math.abs(v - q[k]) > JUMP)) n++;
  }
  return n;
}

/** How long it is at it, where each does what it is nearest to (s). */
const timeOf = (over: Over, others: readonly Over[], here: Stop): number =>
  over.left(1, undefined, others, here, here.out[0]).reduce((sum, row) => sum + over.along(row).time + TURNS, 0);

/** `name` is what the part is held by. At the end, why there was none; `goes` puts it at a place, on a stage where nothing else moves. */
export function* findOver(plant: Plant, seeker: Seeker, part: Part, floor: Floor, given: Place, name: string, goes: (to: Place) => void): Generator<Fit, string> {
  const { arm, foot } = seeker, { patch, at, finish, mates } = part, tried: Fit[] = [], room = mates.map((m) => yieldsOf(plant, m.arm, part, m.finish)), rough = new Map([finish, ...mates.flatMap((m) => m.finish ?? [])].map((f) => [f, few(patch, f)]));
  /** Everybody at it with this one where it is now: those that do the same together, and itself first. */
  const crew = (rows?: ReadonlyMap<Finish, Rows>): Over[][] => {
    const own = mates.some((m) => m.finish) ? [yieldsOf(plant, arm, part, finish)] : [], all = [workedOut(plant, arm, finish, part, room, rows?.get(finish)), ...mates.flatMap((m, i) => (m.finish ? [workedOut(plant, m.arm, m.finish, part, [...own, ...room.filter((_, k) => k !== i)], rows?.get(m.finish))] : []))];
    return [...new Set(all.map((o) => o.course.finish.does))].map((does) => all.filter((o) => o.course.finish.does === does));
  };
  const share = (all: readonly Over[][]) => all.reduce((sum, some) => sum + reached(some), 0) / all.length;
  const { places, shut } = placesOver(seeker, patch, at, floor, goes, () => {
    const all = crew(rough), [[own]] = all;
    return own.course.gets ? share(all) + SHARED * reached([own]) - JUMPS * jumps(own) : 0;
  });
  for (const { at: to, stand } of [...(floor.isFree(given.at, foot, given.stand) ? [given] : []), ...places]) {
    if (tried.length === TRIES) break;
    if (tried.some((o) => Math.hypot(o.at.x - to.x, o.at.y - to.y, o.stand - stand) < APART)) continue;
    goes({ at: to, stand });
    const all = crew(), takes = all.map((some) => Math.max(...some.map((o) => timeOf(o, some.filter((b) => b !== o), { out: [arm.ready], lean: 0 }))));
    tried.push({ at: to, stand, gets: all[0][0].course.gets ? share(all) : 0, takes: takes.reduce((sum, t) => sum + t) });
  }
  // A hundredth of the part more or less doesn't matter.
  const parts = ({ gets }: Fit) => Math.round(100 * gets), time = ({ takes, stand }: Fit) => takes * (1 + LOW * stand);
  yield* tried.filter((t) => t.gets > 0).sort((a, b) => parts(b) - parts(a) || time(a) - time(b));
  return shut ? 'There is no room for it where it could do that' : `Can’t reach ${name}`;
}
