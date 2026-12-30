/** How an arm holds its tool for one sort of work at a unit: at each spot, along each stroke, and from one straight to the next. */
import type { Vec3 } from '../../../../math/linear/vec';
import type { Poses } from '../../arm/types';

/** One thing that is done to a unit, and the poses it is done in, from where it begins to where it ends; a spot has only one. */
export interface Held {
  i: number;
  /** The way the tool is turned for it. */
  turn: number;
  poses: Poses;
}

export interface Holding {
  /** So many ways to turn the tool there are, the best first. */
  readonly turns: number;
  /** So many of them are looked at in one moment. */
  readonly once: number;
  /** How fast the tool goes while it is at work, where that matters (m/s). */
  readonly pace?: number;
  /** Where that is, in the arm's own frame. */
  at(i: number, stop: number): Vec3;
  /** Null where it can't; `from` is near. */
  holds(i: number, stop: number, turn: number, from: readonly number[]): Poses | null;
  /** From one that ends to the next one that begins, without backing off; null where that is no way. */
  links(a: Held, b: Held, stop: number): Poses | null;
  /** From where one begins, or ends, out to where there is room all round; and further out still, if that goes. */
  leaves(held: Held, stop: number, isEnd: boolean): Out | null;
}

export interface Out {
  out: Poses;
  further?: Poses;
}
