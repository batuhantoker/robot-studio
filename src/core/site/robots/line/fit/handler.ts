/** What a robot does with panels but for the unit: off their conveyor and back onto it, and the ways between its stops. */
import { type Vec3, norm, sub } from '../../../../math/linear/vec';
import type { Good } from '../../../goods';
import { say } from '../../../people/jobs/words';
import { partOf } from '../../../products/all';
import type { Say } from '../../../run/behaviour';
import { pointsAt } from '../../arm/aim';
import type { Leg, Stop } from '../../arm/types';
import { ridesAt } from '../../moves/held';
import { AtLine, LOOKS, STUCK } from '../at-line';
import type { Ways } from '../ways';
import type { Fits } from './fits';
import { holdOf } from './stands';
import type { Fit } from './whole';

/** Its cups take hold of a panel and let go of it in so long (s). */
const GRIPS = 0.6;
export const OPENS = 0.4;

const stays = ({ out: [q] }: Stop): Leg => ({ time: 0, at: () => [...q] });

/** "the front left door", and "module 2" where that has a number. */
export function wordOf({ what }: { what: string }): string {
  const word = partOf(what).label.toLowerCase();
  return /\d$/.test(word) ? word : `the ${word}`;
}

export abstract class Handler extends AtLine<Fits> {
  protected ways: Ways | null = null;
  /** The panel its cups are at, and where its tool was as they touched it. */
  private touches: { deep: readonly number[]; tip: Vec3 } | null = null;

  override get cups(): readonly number[] | undefined {
    const { touches, held, arm, q } = this, far = touches && !held ? norm(sub(pointsAt(arm, q).p, touches.tip)) : 0;
    return touches?.deep.map((v) => v + far);
  }

  protected takes(fit: Fit, good: Good): void {
    const { plant, key, arm, arm: { grip: { min, max } } } = this, leaves = () => this.sets(fit.leaves, fit.near, () => this.thinks());
    this.touches = { deep: fit.deep, tip: pointsAt(arm, fit.touch.out[0]).p };
    this.sets(fit.on, fit.touch, () => this.waits(GRIPS, () => {
      // It may have gone on when somebody told it to.
      if (!plant.take(good, null, key)) return this.waits(OPENS, leaves, max);
      [this.held, this.here] = [{ good, hold: holdOf(arm), fixed: fit.fixed, deep: fit.deep }, fit.has];
      this.starting(fit.lifts, fit.off, () => this.thinks());
    }, min));
  }

  /** Straight out of a unit, or up off the hooks with a panel: it may come back there when somebody has led it away. False when it is at neither. */
  protected getsOut({ all }: Fits): boolean {
    const { here } = this, out = all.flatMap((f): [Stop, Leg, Stop][] => [[f.there, f.out, f.before], [f.has, f.lifts, f.off]]).find(([at]) => at === here);
    if (out) this.starting(out[1], out[2], () => this.thinks());
    return !!out;
  }

  protected hangsBack(fit: Fit, good: Good): boolean {
    const { plant, here, arm, arm: { grip: { max } }, set: { from } } = this, thinks = () => this.thinks();
    if (!plant.places(good, from).length) return false;
    this.says = say('works', `Hangs ${wordOf(good)} back`);
    if (here !== fit.off) return this.heads(fit.off, fit, thinks) !== null;
    this.sets(fit.lowers, fit.touch, () => {
      if (!plant.put(good, from, ridesAt(arm, this.q, fit.fixed))) return this.sets(fit.lifts, fit.off, thinks);
      this.held = null;
      this.waits(OPENS, () => this.sets(fit.leaves, fit.near, thinks), max);
    });
    return true;
  }

  /** Past the unit that stands there, or where none does out of the way of those that come. */
  private way(to: Stop, stop: number, fits?: (leg: Leg) => boolean): Leg | null | undefined {
    const { here, held, stands, keepsOut: out } = this;
    return this.ways!.go(here, to, held, stands?.stop ?? stop, { fits, out });
  }

  /** Off to one of its stops, unless it is there, as soon as nobody is in the way. Null where there is no way, undefined while that isn't known or it takes a unit that stands there. */
  protected heads(to: Stop, { stop }: Fit, then: () => void, { next, gives }: { next?: Leg; gives?: () => void } = {}): Leg | null | undefined {
    const { here, held } = this, way = (fits: (l: Leg) => boolean) => this.way(to, stop, fits), leg = here === to ? stays(to) : way((l) => this.passes(l, held));
    if (leg) this.starting(leg, to, then, { other: way, next, gives });
    return leg === null && this.keepsOut ? void this.idles(this.waiting) : leg;
  }

  /** Nothing to do: it waits there. */
  protected idles(why: Say, at?: Stop): void {
    const { here } = this;
    this.says = why;
    this.rests();
    if (!at || here === at || this.isAside) return this.waits(why.state === 'blocked' ? STUCK : LOOKS);
    const leg = this.way(at, 0);
    if (leg !== undefined && !(leg && this.starting(leg, at, () => this.thinks(), { asks: false }))) this.waits(LOOKS);
  }
}
