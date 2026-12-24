/** A grip around a real object: how a hand takes it, the way there once solved, and the clip that plays it. */
import type { Transform } from '../../math/linear/transform';
import type { Vec3 } from '../../math/linear/vec';
import type { MotionClip } from '../../motion/types';
import type { Held } from '../closure';
import type { HeldShape } from '../held';
import type { Stand } from '../stand';

export interface Digit {
  /** Motors set before it closes, by name: a thumb's swing across the palm, a finger's spread, a finger folded aside. */
  set?: Record<string, number>;
  /** Motors that close it, with how fast each goes against the others, signed towards the palm. */
  close?: Record<string, number>;
  /** Where a closing motor gives up, if short of its range. */
  stop?: Record<string, number>;
}

export interface Grasp {
  name: string;
  label: string;
  hint: string;
  shape: HeldShape;
  /** The object's seat in the hand, in a right hand's model frame. */
  at: Transform;
  /** What brings the object to the hand and takes it away. */
  stand: Stand;
  /** Closing order: digits in one group move together, each group a beat behind the last. */
  order: string[][];
  /** By limb name; `hand` closes every finger at once, for a hand with one synergy. */
  digits: Record<string, Digit>;
  /** Fingers meant to end on the surface, when not every closing digit can (a synergy stops at its first contact). */
  touch?: string[];
  /** The hand's open pose where it differs from the catalog's, wide enough for every object it takes. */
  open?: Record<string, number>;
  /** The object sizes this grip stays clean at, when narrower than the slider's reach. */
  sizes?: [number, number];
}

export interface DigitPath {
  name: string;
  motors: number[];
  /** Whole motor vectors from the open hand to contact. */
  path: number[][];
  delay: number;
  touching: number[];
}

export interface GraspPlan {
  grasp: Grasp;
  held: Held;
  stand: Stand;
  /** What the hand stands on. */
  floor: number;
  open: number[];
  shut: number[];
  digits: DigitPath[];
}

export interface GraspClip extends MotionClip {
  shape: HeldShape;
  standing: Stand;
  /** When each stage of the cycle plays, for sampling it. */
  beats: { arriving: number; open: number; closing: number; contact: number; hold: number; release: number };
  /** Where the object is at time t: on the stand, or still in the grip. */
  held(t: number): Transform;
  /** The stand's offset from its seat at time t. */
  stand(t: number): Vec3;
}
