/** A robot that paints cars: it goes over the body stroke by stroke, and the colour grows behind its gun. */
import type { Good } from '../../../goods';
import { sprayed } from '../../../line/crafts/paint';
import { COLOURS } from '../../../products/colours';
import { type Finish, finishOf } from '../../../surface/finishes';
import type { Berth } from '../berth';
import type { Deed } from './chain';
import { Seamer } from './seamer';
import { Strokes } from './strokes';

/** A stroke is only done once the gun is at its end. */
const ALMOST = 0.999;

export class Sprayer extends Seamer {
  protected readonly does = 'paint';
  protected readonly doing = 'Paints the body';
  /** Whether its gun is on. */
  runs = false;
  private strokes: Strokes | null = null;
  private over: { deed: Deed; car: Good; stop: number } | null = null;

  get finish(): Finish {
    return finishOf(this.arm.covers!, this.set.speed / 100);
  }

  /** What it sprays. */
  get color(): string | undefined {
    const colour = this.over?.car.begun?.colour;
    return colour && COLOURS[colour].hex;
  }

  /** It never sprays past the car. */
  get hits(): boolean {
    return this.runs;
  }

  override step(dt: number): void {
    super.step(dt);
    const { over, leg, strokes } = this;
    this.runs = !!over && !!strokes && leg === over.deed.along && !this.isUp;
    if (this.runs) sprayed(over!.car, over!.deed.i, Math.min(strokes!.share(over!.deed.i, over!.stop, this.q), ALMOST));
  }

  protected holding(berth: Berth, isGood: (q: readonly number[], stop: number) => boolean): Strokes {
    return (this.strokes = new Strokes(this.arm, berth, this.finish, isGood));
  }

  protected works(deed: Deed, car: Good, stop: number, then: () => void): void {
    this.over = { deed, car, stop };
    this.starting(deed.along!, deed.to, () => {
      this.over = null;
      then();
    });
  }
}
