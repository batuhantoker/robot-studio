/** An arm at work, as its planner sees it: its joints, its tool, where it stands, what it runs into, and what may run into it. */
import type { Chain } from '../../../chain/model/types';
import type { Transform } from '../../../math/linear/transform';
import type { Vec3 } from '../../../math/linear/vec';
import type { ToolGeometry } from '../../../task/types';
import type { Solid } from '../../kind';
import type { Covers } from '../../surface/finishes';

/** What the tool takes hold of a good with. */
export interface Grip {
  /** Opening between its jaws at the least and at the most (m). */
  min: number;
  max: number;
  /** Two jaws take a good by its sides, three fingers or two pairs of them from all round, cups and poles by its top. */
  takes?: 'sides' | 'three' | 'around' | 'top';
  /** How far a good reaches up between the jaws (m). */
  deep?: number;
  /** Where the face of a jaw that does not move is, along the jaw axis from the tool point (m). */
  still?: number;
  /** Where the cups or poles are from the tool's middle, along the jaw axis and across it, and how far each reaches (m). */
  cups?: readonly (readonly [x: number, z: number, around: number])[];
  /** From as far as a cup stands out to where it is pushed in all the way, for those that give (m). */
  gives?: number;
  /** A magnet holds nothing else. */
  onlySteel?: boolean;
  /** It has nut runners between its jaws, and is made for the wheels of units. */
  bolts?: boolean;
}

/** A round bar with round ends, `wide` from its middle to its outside (m). */
export interface Bar {
  from: Vec3;
  to: Vec3;
  wide: number;
  /** The same more exactly, as several bars. */
  fine?(): readonly Bar[];
  /** Of its tool. */
  tool?: true;
}

export interface Arm {
  chain: Chain;
  tool: ToolGeometry;
  grip: Grip;
  /** For a tool that works on surfaces, and holds nothing. */
  covers?: Covers;
  /** For one that joins two sheets with spots, one electrode on either side of them. */
  welds?: boolean;
  /** Its own frame on the stage. */
  base: Transform;
  /** Bent over its work: it begins here, and looks for the way to every spot from here. */
  ready: number[];
  /** Other ways to stand there, for where it can't work like that. */
  others?: readonly (readonly number[])[];
  /** What it lifts besides its tool (kg); null where nobody says. */
  lifts: number | null;
  /** How fast each joint goes at the most (rad/s, m/s), where somebody says. */
  fast?: readonly number[];
  /** It works beside people, so its tool goes slower. */
  cobot?: boolean;
  /** Whether it touches itself, its stand or one of these in this pose, its jaws that far open; or what it has `held`, but for its tool. With `to`, also one of these on the way to that pose. A panel under its cups is so much further than the tool under each, `deep`. */
  touches(q: readonly number[], solids: readonly Solid[], gap: number, held?: Solid, to?: readonly number[], deep?: readonly number[]): boolean;
  /** Where its parts are on the stage in this pose, from its foot on, for other arms to keep clear of. */
  bars(q: readonly number[]): Bar[];
}

/** A way to hold a good that stands upright. */
export interface Hold {
  /** The working end, from the middle of the good's underside and in the good's own frame (m). */
  at: Vec3;
  /** Which way the jaws close, from the good's length, and how far the tool leans across that instead of pointing straight down (rad). */
  turn: number;
  lean: number;
  /** How far the jaws are open around it, and before that (m). */
  gap: number;
  open: number;
}

/** Poses one behind the other. */
export type Poses = readonly (readonly number[])[];

/** Where an arm is or could be: its poses from there out to where there is room all round, and how its tool leans. */
export interface Stop {
  out: Poses;
  lean: number;
  /** From there on even further out, for ways that need more room. */
  further?: Poses;
  /** The long way round: from there on back over what the arm works on, and the poses it is ready in, first as it stands there and then as it usually does. */
  back?(): { over: Poses; ready: Poses };
}

/** So long this takes (s), and where the joints are at a moment of it. */
export interface Leg {
  time: number;
  at(t: number): number[];
  /** Its tool goes no faster than that (m/s), where it is at work on the way. */
  pace?: number;
}
