/** The contract every end-effector builder implements. */
import type * as THREE from 'three';
import type { MaterialSet } from '../../materials/library';

export interface EffectorOptions {
  mats: MaterialSet;
  /** Flange centre and tool point in the last link frame. */
  flange: THREE.Vector3;
  tip: THREE.Vector3;
  approach: THREE.Vector3;
  size: number;
  payload: number;
}

/** Opening between the contact faces (m). A vacuum cup reads `min` as suction on. */
export interface GripControl {
  min: number;
  max: number;
  /** Opening when nothing is being handled. */
  rest: number;
  /** Two flat jaws take a part by its sides, three fingers or two pairs of them from all round, cups and poles by its top. Pilot lays it to fit; without this it stays as it lay. */
  takes?: 'sides' | 'three' | 'around' | 'top';
  /** How far a part reaches up between the jaws, from their tips to the tool's body (m). */
  deep?: number;
  /** Between its jaws are five nut runners, for the wheels of units. */
  bolts?: true;
  /** Where the face of a jaw that does not move is, along the jaw axis from the tool point (m): a part comes to lie against it. */
  still?: number;
  /** Its jaws swing on hinges, so where they meet a part depends on how deep that lies between them: only the drawing tells. */
  swings?: boolean;
  /** Where the cups or poles are, from the tool's middle: along the jaw axis and across it, and how far the tool reaches around each (m). */
  cups?: [x: number, z: number, around: number][];
  /** For cups that give way: from as far as one stands out to where it is pushed in all the way (m), and how much further than the working end the part is under each of them, or nothing for a flat one. Seen from the next `set` on. */
  gives?: number;
  follows?(deep?: readonly number[]): void;
  /** `across` is for tools with a second pair of fingers at right angles, which can stop at another opening. */
  set(gap: number, across?: number): void;
}

/** What a tool leaves on the surface under its tip, all in metres and seconds. */
export interface Laid {
  look: 'glue' | 'weld' | 'screw' | 'paint';
  wide: number;
  /** How much wider it gets for every metre the surface is off. */
  spread?: number;
  /** The farthest from a surface it still lays anything. */
  within: number;
  /** For one thing at a time: how long that takes, after which the tool stops by itself. */
  after?: number;
}

/** A tool that works on a part instead of holding it; Space in Pilot starts and stops it. */
export interface RunControl {
  /** What it does, as its button says it: "Weld". */
  label: string;
  lays?: Laid;
  /** How far it reaches around its tip, where that is wide (m). */
  foot?: number;
  /** For one that takes a sheet from both sides: how far its arm goes on past the tip, behind the sheet (m). */
  behind?: number;
  /** For one that only looks: how wide and how long what it sees at once is from so far off, and how far off it still sees sharply (m). */
  sees?: { wide: number; long: number; off: number; far: number };
  /** Light or mist, with its origin at the working end and +y on to the part; drawn by whoever runs the tool. */
  glow?: THREE.Object3D;
  /** For one that sprays paint: in which colour; without one in its own. */
  tint?(color?: string): void;
  /**
   * Draw it at `power`, which goes from 0 to 1 as it starts and back as it stops, after `t` seconds of full power.
   * `room` is how far the surface ahead is from the working end (m).
   */
  set(power: number, t: number, room: number): void;
}

export interface Effector {
  group: THREE.Group;
  /** Null for tools that do not grip (torch, spindle, bare flange). */
  grip: GripControl | null;
  /** Only on tools that run. */
  run?: RunControl;
  /** Flange to working end (fingertips, cup lip, nozzle) along the approach; may exceed the tool point. */
  reach: number;
  /** The payload marker, shown only in Physics mode. */
  payload: THREE.Object3D | null;
}

export type EffectorBuilder = (o: EffectorOptions) => Effector;
