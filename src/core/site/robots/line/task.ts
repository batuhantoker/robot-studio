/** What a robot at a line has to do to each car there, and what it needs to know for that. */
import type { Good } from '../../goods';
import type { Spot } from '../../types';

/** Where those stand that do the same to the cars there, the first of them first, what each of them takes things from, and which of them it is. */
export type Feet = () => { all: readonly Spot[]; from: readonly string[]; me: number };

/** What a robot does to each car. */
export interface Task {
  /** It knows all that it can do; enough to begin with; and there is nothing more to find out. */
  isReady: boolean;
  readonly canBegin: boolean;
  readonly isDone: boolean;
  /** Another moment to think. */
  goesOn(): void;
  /** So many of the things that fall to it, and so many it gets to. */
  readonly share: number;
  readonly gets: number;
  /** What it would take to get to more, unless that is another place or a larger arm. */
  readonly lacks?: 'nozzle' | 'bolts' | 'cups';
}

/** A car that stands there, at which stop, and which stand of all that is. */
export interface Stands {
  car: Good;
  stop: number;
  n: number;
}
