/** A robot with a spot welding gun: it joins the panels of a body, spot by spot. */
import { SPOT } from '../../../../robot/effectors/spot';
import type { Good } from '../../../goods';
import { WELD } from '../../../line/crafts/weld';
import type { Berth } from '../berth';
import type { Deed } from './chain';
import type { Holding } from './holding';
import { Seamer } from './seamer';
import { Spots } from './spots';

export class Welder extends Seamer {
  readonly craft = WELD;
  protected readonly doing = 'Welds the body';
  /** Where the arm was at its last spot, and since when the current has been on there. */
  flash: { q: readonly number[]; since: number } | null = null;

  protected holding(berth: Berth, isGood: (q: readonly number[], stop: number) => boolean): Holding {
    return new Spots(this.arm, berth, isGood);
  }

  /** The gun shuts, the current flows, and it opens again. */
  protected works(_deed: Deed, _car: Good, _stop: number, then: () => void): void {
    this.waits(SPOT.shuts, () => {
      this.flash = { q: this.q, since: this.plant.time };
      // Its jaws count as at work for as long as they are shut, so that nobody asks it to make room.
      this.waits(SPOT.flows, () => { then(); this.waits(SPOT.opens, null, this.arm.grip.max); }, 0);
    }, 0);
  }
}
