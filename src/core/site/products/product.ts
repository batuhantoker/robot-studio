/** What a line builds: the parts it is made of, the order they go on in, and where it is welded, painted and glued. All in its own frame: x forward, y left, z up, 0 at its underside. */
import type { Vec3 } from '../../math/linear/vec';
import type { GoodKind } from '../loose/ready';
import type { ColourId } from './colours';
import type { Body } from './made/body';
import type { ProductData } from './made/data';
import type { Zone } from './own/axis';
import type { Called } from './words';

/** A place on a sheet and the way out of it. */
export interface Place {
  p: Vec3;
  n: Vec3;
}

export interface Part extends GoodKind {
  /** The middle of the underside of its box where it goes: there its own frame begins, which is turned as that of the whole. */
  at: Vec3;
  /** Where the middle of a gripper goes when it is in its place. */
  hold: Place;
  /** What has to be there first: other parts, or what is done to the whole. */
  after: readonly string[];
  /** What fixes it, unless it is only pushed on: glue, or the nuts of a wheel. */
  by?: 'glue' | 'bolts';
  /** What is said where there is none yet, "doors"; else its label. */
  called?: string;
  /** Cups only hold it below that (m), where there is a window in it. */
  whole?: number;
}

export interface Spot {
  id: string;
  /** The two parts it joins, the one whose sheet is outside first. */
  joins: readonly [string, string];
  /** Its middle on the outer sheet, the way out of it, and the way along the sheet to its free edge, where the arms of a gun come in. */
  p: Vec3;
  n: Vec3;
  free: Vec3;
}

/** The way a spray gun goes once over it. */
export interface Stroke {
  /** Those of one half of a side are done one after the other. */
  seam: string;
  way: readonly Place[];
  /** How long it is (m). */
  long: number;
}

/** A place on a bead of glue with the part where it goes: out of its inner face, which is where the nozzle is, and the way the bead goes. */
export interface Dab {
  p: Vec3;
  n: Vec3;
  way: Vec3;
}

/** Parts that one conveyor brings, by turns. */
export interface PartSet {
  label: string;
  /** Shorter, for the conveyor that brings them. */
  called?: string;
  parts: readonly string[];
}

/** What is built on a line, stop by stop. One of them on its way is a unit. */
export interface Product extends Called {
  id: string;
  label: string;
  parts: Readonly<Record<string, Part>>;
  /** Their names, for places in lists. */
  pieces: readonly string[];
  /** The words that go into its `done`, in the order of the line: each part once it is on, and between them what is done to the whole: 'welded', 'primed', 'painted', 'checked'. */
  steps: readonly string[];
  sets: Readonly<Record<string, PartSet>>;
  /** How far one may have come at the start, by the last step that is done. */
  states: readonly (readonly [step: string, label: string])[];
  /** What it can be painted in, by turns. */
  colours: readonly ColourId[];
  /** Where the posts of its skid stand, from the middle on (m). */
  feet: readonly number[];
  /** The box round it, to look at first: what is far off that needs no closer look. */
  box: readonly [lo: Vec3, hi: Vec3];
  /** One that is written down as parts, and what each of them is made up of, in the frame of the whole. */
  data?: ProductData;
  bodies?(part: string): readonly Body[];
  /** Where another one can be drawn out from it, along each axis: all else of it only moves. */
  gives?: readonly [Zone[], Zone[], Zone[]];
  /** The one it looks like, and where each corner of that is on it, and which way its surface goes there; the same ones where nothing is said. */
  like?: Product;
  moves?(p: Vec3): Vec3;
  turns?(p: Vec3, n: Vec3): Vec3;
  /** Less than 0 inside, and 0 on its outside. */
  outside(p: Vec3): number;
  /** How far off its outside a place is, less than 0 inside (m). */
  off(p: Vec3): number;
  /** Where a line from inside comes out of it, at one of its parts. */
  through(part: string, from: Vec3, way: Vec3): Vec3;
  /** Whether anything of a part is so near to a place in the part's own frame. */
  fills(part: string, p: Vec3, far: number): boolean;
  /** These are worked out when they are first asked for, as that takes a moment. A part that isn't glued has no bead; else it comes back to its first place. */
  spots(): readonly Spot[];
  strokes(): readonly Stroke[];
  bead(part: string): readonly Dab[];
}
