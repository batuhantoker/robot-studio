/** What an arm could do of its share from where it stands, leaving out whether it finds its ways: quick enough to look at hundreds of places. */
import { type Transform, compose, identityTransform } from '../../../../math/linear/transform';
import { newGood } from '../../../goods';
import { needsGlue } from '../../../line/crafts/glue';
import { partOf } from '../../../products/all';
import { finishOf } from '../../../surface/finishes';
import type { Arm } from '../../arm/types';
import { facing } from '../../arm/upright';
import type { Berth } from '../../line/berth';
import { type Nozzle, roundsPast } from '../../line/fit/glued';
import { type Grasp, elsewhereOf, graspsOf } from '../../line/fit/grasps';
import { standsAt } from '../../line/fit/stands';
import { puts, takes } from '../../line/fit/straight';
import type { Holding } from '../../line/seams/holding';
import { Spots } from '../../line/seams/spots';
import { Strokes } from '../../line/seams/strokes';
import type { Planner } from '../../work/planner';

/** An arm where it stands, and the units before it. */
export interface There {
  arm: Arm;
  planner: Planner;
  berth: Berth;
}

/** One thing to do to a unit, and at which of its stops. */
export interface Deed {
  i: number;
  stop: number;
}

/** How it holds its tool at one of them. */
interface At {
  turn: number;
  q: readonly number[];
}

/** Those of these spots or strokes that it can't hold its tool at. It leaves off once they are more than `most`; a quick look starts only from how the arm is ready. */
export function missed({ arm, planner, berth }: There, speed: number, share: readonly Deed[], most = Infinity, isQuick = false): Deed[] {
  const isGood = (q: readonly number[], stop: number) => berth.isBeside(q, stop, !arm.welds) && planner.isClear([q], { gap: arm.grip.max });
  const holding: Holding = arm.welds ? new Spots(arm, berth, isGood) : new Strokes(arm, berth, finishOf(arm.covers!, speed), isGood), seeds = [arm.ready, ...(isQuick ? [] : (arm.others ?? []))], out: Deed[] = [];
  let last: At | null = null;
  for (const deed of share) {
    if (out.length > most) break;
    const { i, stop } = deed, tries = (turn: number, from: readonly number[]) => { const poses = holding.holds(i, stop, turn, from); return poses && { turn, q: poses.at(-1)! }; };
    let held: At | null = last && tries(last.turn, last.q);
    for (let turn = 0; !held && turn < holding.turns; turn++) for (const seed of seeds) if ((held = tries(turn, facing(arm, seed, holding.at(i, stop))))) break;
    last = held ?? last;
    if (!held) out.push(deed);
  }
  return out;
}

/** So many ways to hold a panel somewhere else are enough where none of the best does. */
const ELSEWHERE = 4;

/** The ways to hold a panel by which it gets that onto the unit: the best that do, or else some others; or only the first of the best. */
export function puttable(there: There, what: string, stop: number, isOne = false): Grasp[] {
  const { arm, berth } = there, good = newGood(what), place = compose(berth.units[stop], { ...identityTransform(), p: partOf(what).at });
  if (arm.lifts !== null && good.mass > arm.lifts) return [];
  const all = graspsOf(arm.grip, what), isGood = (grasp: Grasp) => standsAt(arm, place, grasp).some((q) => puts(there, place, grasp, q, good, stop).length);
  if (isOne) return [all.find(isGood)].filter((grasp) => !!grasp);
  const best = all.filter(isGood), more: Grasp[] = [];
  if (!best.length) for (const grasp of elsewhereOf(arm.grip, what)) if (isGood(grasp) && more.push(grasp) === ELSEWHERE) break;
  return best.length ? best : more;
}

/** Of these, those by which it gets it off its hanger, which has it there. */
export function takable(there: There, what: string, hangs: Transform, grasps: readonly Grasp[]): Grasp[] {
  const good = newGood(what);
  return grasps.filter((grasp) => standsAt(there.arm, hangs, grasp).some((q) => takes(there, hangs, grasp, q, good).length));
}

/** Of these, those by which it gets it past the nozzle, where that has to be. */
export function gluable(there: There, what: string, nozzle: Nozzle | null, grasps: readonly Grasp[]): Grasp[] {
  if (!needsGlue(what)) return [...grasps];
  return nozzle ? grasps.filter((grasp) => { const goes = roundsPast(there, grasp, what, nozzle); let next = goes.next(); while (!next.done) next = goes.next(); return next.value.length; }) : [];
}
