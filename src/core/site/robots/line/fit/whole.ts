/** One panel all the way: off its conveyor, past a nozzle where it needs glue, onto a unit, and back; put together from the straight ways for each of these. */
import type { Transform } from '../../../../math/linear/transform';
import { mostOf, paced } from '../../arm/pace';
import type { Leg, Poses, Stop } from '../../arm/types';
import { fixedAs } from '../../moves/held';
import type { Ways } from '../ways';
import type { Nozzle, Round } from './glued';
import type { Grasp } from './grasps';
import { unwound } from './stands';
import type { Placed, Taken, There } from './straight';

/** How fast it goes to a panel, off with it, past the nozzle, onto the unit and away again (m/s). */
const PACE = { on: 0.4, lifts: 0.3, glue: 0.25, in: 0.25, out: 0.4 };
/** From one pose at the conveyor only so many of the nearest ways past the nozzle count. */
const NEAREST = 3;

/** One panel for the units at one stop. */
export interface Fit {
  i: number;
  what: string;
  stop: number;
  fixed: Transform;
  /** How much further than its tool each cup finds the panel (m). */
  deep: readonly number[];
  /** Before the hanger, at it with the panel still on it or in its hand, and away from there with it. */
  near: Stop;
  touch: Stop;
  has: Stop;
  off: Stop;
  /** For glass: before the nozzle, once round past that and back, and how much of the glue is on after so long. */
  glue?: { id: string; at: Stop; leg: Leg; laid(t: number): number };
  /** Before the unit, and with the panel in its place. */
  before: Stop;
  there: Stop;
  /** Straight to the panel and back; off the hooks with it and back onto them; onto the unit and back. */
  on: Leg;
  leaves: Leg;
  lifts: Leg;
  lowers: Leg;
  in: Leg;
  out: Leg;
}

export interface Setting extends There {
  ways: Ways;
  /** Where each panel hangs at the front of the conveyor. */
  hung: ReadonlyMap<string, Transform>;
  /** What falls to it, and at which stop. */
  share: readonly { i: number; stop: number }[];
  /** Where glass gets its glue. */
  nozzle?: Nozzle | null;
}

const back = (poses: Poses): Poses => [...poses].reverse();
export const stopAt = (poses: Poses, further?: Poses): Stop => ({ out: poses, lean: 0, further: further?.length ? further : undefined });

/** The poses it is made of, and how long the joints need from one to the next (s). */
export interface Whole { grasp: Grasp; a: Taken; round: Round | null; b: Placed; time: number }

/** All that can follow on taking a panel like that. From the unit it goes on to the `next` one. */
export function wholes({ arm }: Setting, grasp: Grasp, a: Taken, rounds: readonly (Round | null)[], to: readonly Placed[], next: readonly number[] = a.q): Whole[] {
  const { joints: fast } = mostOf(arm), takes = (p: readonly number[], q: readonly number[]) => Math.max(...p.map((v, k) => Math.abs(v - q[k]) / fast[k]));
  const near = (poses: Poses, q: readonly number[]) => { const by = unwound(arm, poses, q); return (some: Poses) => some.map((p) => p.map((v, k) => v + by[k])); };
  const past = rounds.map((r) => { const turn = r && near([...r.poses, ...r.further], a.q), round = r && { ...r, poses: turn!(r.poses), further: turn!(r.further) }; return { round, time: round ? takes(a.q, round.poses[0]) : 0 }; });
  return past.sort((x, y) => x.time - y.time).slice(0, NEAREST).flatMap(({ round, time }) => to.map((b) => {
    const q = round?.poses[0] ?? a.q, turn = near([...b.line, ...b.further], q), [there] = turn([b.q]);
    return { grasp, a, round, b: { q: there, line: turn(b.line), further: turn(b.further) }, time: time + takes(q, there) + takes(there, next) };
  }));
}

export function made({ arm, nozzle }: Setting, { i, what, stop }: Pick<Fit, 'i' | 'what' | 'stop'>, { grasp, a, round, b }: Whole, hangs: Transform): Fit {
  const last = a.lifts.length - 1, past = round && paced(arm, round.poses, [round.from, round.to], PACE.glue);
  return {
    i, what, stop, fixed: fixedAs(arm, a.q, hangs), deep: grasp.deep,
    near: stopAt([a.on.at(-1)!], a.onFurther), touch: stopAt(a.on), has: stopAt(a.lifts), off: stopAt([a.lifts.at(-1)!], a.liftsFurther), before: stopAt([b.line.at(-1)!], b.further), there: stopAt(b.line),
    ...(round && { glue: { id: nozzle!.id, at: stopAt([round.poses[0]], round.further), leg: past!, laid: (t) => Math.min(Math.max((past!.passed(t) - round.from) / (round.to - round.from), 0), 1) } }),
    on: paced(arm, back(a.on), [], PACE.on), leaves: paced(arm, a.on, [], PACE.on), lifts: paced(arm, a.lifts, [a.corner], PACE.lifts), lowers: paced(arm, back(a.lifts), [last - a.corner], PACE.lifts), in: paced(arm, back(b.line), [], PACE.in), out: paced(arm, b.line, [], PACE.out),
  };
}
