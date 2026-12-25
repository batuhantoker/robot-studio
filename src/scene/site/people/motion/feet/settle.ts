/** The feet of a body that stands: each is brought back under it when it is too far from there, one after the other. */
import { into, turned } from '../../../../../core/site/frames';
import type { Spot } from '../../../../../core/site/types';
import { type Foot, aim, land, lift } from './foot';
import { type Legs, type Way, beside, under } from './places';

/** Seconds such a step takes in the air, and moments a second in which the heel comes up before it, or goes down again. */
const TAKES = 0.36, RISES = 2.2;
/** A foot this far from its place, ahead or to the side (m), or turned from it (rad), is set right. */
const OFF = 0.12, ASIDE = 0.075, TWISTED = 0.24;
/** Moments between which a foot is flat on the floor, for one that stands until `stood`: in parts of that. */
const FLAT = 0.3, HEEL = 0.55;

/** How badly a foot must go: from 1 on it does. */
function wrong({ from: f }: Foot, side: number, at: Spot, way: Way, legs: Legs): number {
  const { x, y, yaw } = into(under(at, way, legs, side, 0, TAKES, 0.5), f);
  return Math.max(Math.abs(x) / OFF, Math.abs(y) / ASIDE, Math.abs(turned(yaw)) / TWISTED);
}

export function settle(feet: readonly [Foot, Foot], stood: number, at: Spot, way: Way, legs: Legs, dt: number): void {
  const flies = feet.some((f) => f.air !== null), need = feet.map((foot, side) => wrong(foot, side, at, way, legs)), rising = (side: number): boolean => feet[side].moment > HEEL * stood + 0.01;
  const worst = rising(0) !== rising(1) ? Number(rising(1)) : Number(need[1] > need[0]), next = !flies && need[worst] > (rising(worst) ? 0.5 : 1) ? worst : -1;
  feet.forEach((foot, side) => {
    const other = feet[1 - side].from, place = (rest: number): Spot => beside(under(at, way, legs, side, rest, TAKES), other, side, legs);
    if (foot.air !== null) {
      aim(foot, place((1 - foot.air) * TAKES), dt);
      foot.air += dt / TAKES;
      foot.moment = stood + (1 - stood) * Math.min(foot.air, 0.9999);
      if (foot.air < 1) return;
      land(foot);
      foot.moment = 0;
    } else if (side === next) {
      foot.moment = Math.max(foot.moment, HEEL * stood) + RISES * dt;
      if (foot.moment >= stood) lift(foot, place(TAKES), 0);
    } else foot.moment = foot.moment < FLAT * stood ? Math.min(foot.moment + dt, FLAT * stood) : Math.max(foot.moment - RISES * dt, Math.min(foot.moment, HEEL * stood));
  });
}
