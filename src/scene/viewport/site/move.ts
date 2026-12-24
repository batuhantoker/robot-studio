/** Eases the camera of a built stage from one look to another, which is asked for in each frame: panels may open and close on the way. */
import { type Look, between, eyeOf } from './look';
import type { Rig } from './rig';

/** Seconds a move takes. */
const MOVE = 0.5;

export class Move {
  /** `at` is how far it has come. */
  private way: { from: Look; to: () => Look; at: Look; t: number; seconds: number } | null = null;

  constructor(private readonly rig: Rig) {}

  /** The look now, or the one the camera is on its way to. */
  get goal(): Look {
    return this.way ? this.rig.within(this.way.to()) : this.rig.look();
  }

  go(to: () => Look, seconds = MOVE): void {
    this.rig.still();
    const from = this.rig.look();
    this.way = { from, to, at: from, t: 0, seconds };
  }

  /** A frame further; false when there is nowhere to go. */
  step(dt: number): boolean {
    const { way } = this, now = this.rig.look();
    // Somebody else has framed something in the middle of it.
    if (!way || eyeOf(now).distanceTo(eyeOf(way.at)) > (0.1 * now.size) / now.lens) {
      this.way = null;
      return false;
    }
    way.t += Math.min(dt, 0.1) / way.seconds;
    way.at = between(way.from, this.goal, Math.min(way.t, 1));
    this.rig.place(way.at);
    if (way.t >= 1) this.way = null;
    return true;
  }

  /** Be there at once. */
  finish(): void {
    if (this.way) this.rig.place(this.goal);
    this.way = null;
  }

  /** The user takes hold: it stops where it is, but one that changes the lens is over at once. */
  hold(): void {
    if (this.way && this.way.from.lens !== this.goal.lens) this.finish();
    this.way = null;
  }
}
