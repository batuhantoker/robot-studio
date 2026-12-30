/** What a robot at a line has to do to each unit there, and what it needs to know for that. */
import type { Good } from '../../goods';
import { say } from '../../people/jobs/words';
import type { Called } from '../../products/words';
import type { Say } from '../../run/behaviour';
import type { Spot } from '../../types';

/** Where those stand that do the same to the units there, the first of them first, what each of them takes things from, and which of them it is. */
export type Feet = () => { all: readonly Spot[]; from: readonly string[]; me: number };

/** What a robot does to each unit. */
export interface Task {
  /** It knows all that it can do; enough to begin with; and there is nothing more to find out. */
  isReady: boolean;
  readonly canBegin: boolean;
  readonly isDone: boolean;
  /** Another moment to think. */
  goesOn(): void;
  /** Whatever falls to it of a unit, and so much of that it gets to. */
  readonly own: readonly number[];
  readonly gets: number;
  /** What it would take to get to more, unless that is another place or a larger arm: a tool, or that all else could be held or lifted. */
  readonly lacks?: 'nozzle' | 'bolts' | 'cups' | 'hold' | 'strength';
}

/** What it says of what is built there: while it waits for the next one, and once it is at one. */
export const nextOf = ({ one }: Called): Say => say('waits', `Waits for the next ${one}`);
export const worksOn = ({ one }: Called): Say => say('works', `Works on the ${one}`);

/** A unit that stands there, at which stop, and which stand of all that is. */
export interface Stands {
  unit: Good;
  stop: number;
  n: number;
}
