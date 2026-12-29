/** What a passer-by is set to, and what they remember. */
import type { Now } from '../../run/behaviour';
import type { WorkerMemory } from '../jobs/day';

export interface PasserSet extends Record<string, number | string> {
  look: number;
  pace: number;
  walks: string;
  /** Seconds at every corner of a round that is laid out, and before a thing they have come to see. */
  stops: number;
  stays: number;
}

export interface PasserMemory extends WorkerMemory {
  /** The corner they go to next, and which way through the list they go. */
  next: number;
  way: 1 | -1;
  /** Seconds they stay where they are yet. */
  stay: number;
  /** What they go to see: an item, a robot, or '' for a walk on the floor; and what they have been to, the last one last. */
  sees: string;
  seen: string[];
  /** How many times they have chosen, and how many times in a row they didn't get there. */
  picks: number;
  fails: number;
}

export type Me = Now<PasserSet, PasserMemory>;
