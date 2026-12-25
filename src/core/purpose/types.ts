/** What a robot is for, as the builder asks it and as a job on the stage can read it: the work, its figures, and robots that do it. */
import type { EffectorKind } from '../robot/schema/types';

/** How the tool goes about it: all over a surface, from one spot to another, along a line, or from point to point. */
export type Work = 'cover' | 'move' | 'line' | 'points';

/** What on the stage it goes to. */
export type Goal = 'surface' | 'edge' | 'pallet' | 'belt' | 'machine' | 'shelf';

/** A figure with the page that states it. A null is one nobody states; the note says what is chosen here, or left open. */
export interface Stated<T> {
  is: T | null;
  source?: string;
  note?: string;
}

/** A robot that does it: a recipe as in a link, or a whole robot of the library by its catalog id. */
export type Offer = {
  /** When to take this one. */
  says: string;
} & ({ build: string } | { robot: string; lifts: Stated<number>; reaches: Stated<number> });

export interface Purpose {
  name: string;
  /** The work as one word or two: "sanding". */
  doing: string;
  says: string;
  work: Work;
  goal: Goal;
  /** The usual one first; 'flange' where the studio has no tool for it. */
  tools: EffectorKind[];
  /** Presses on the part with its load instead of lifting it. */
  pushes?: true;
  /** What it carries beside its tool, or presses with (kg): the least, what a new robot is asked for, and the most. */
  load: Stated<[least: number | null, usual: number | null, most: number | null]>;
  /** Slowest and quickest along the part (m/s). */
  pace: Stated<[number, number]>;
  /** How far the tool stays from the part (m). */
  distance?: Stated<number>;
  /** How long it stays at a point (s). */
  hold?: Stated<number>;
  robots: Offer[];
  /** What is missing while no robot does it. */
  missing?: string;
}
