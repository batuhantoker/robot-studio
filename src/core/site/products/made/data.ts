/** A product as plain data, as somebody can write it down. All else that robots and the line have to know of it is worked out from that. */
import type { Vec3 } from '../../../math/linear/vec';
import type { ColourId } from '../colours';

/** Which way something is: the front is where the line goes to. */
export type Side = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';
/** What a surface is like. Without a look or a color it is bare sheet, which takes the paint of the whole. */
export type Look = 'painted' | 'plastic' | 'metal' | 'rubber' | 'glass';

export interface ShapeData {
  /** One of these: a box, how long, wide and high (m); the edges of one, as beams; or one that is open at its top. */
  box?: Vec3;
  frame?: Vec3;
  tray?: Vec3;
  /** Or a drum: how far across, and how long along its axis (m). */
  drum?: readonly [across: number, long: number];
  axis?: 'x' | 'y' | 'z';
  /** How thick the beams of a frame or the walls of a tray are (m). */
  thick?: number;
  /** The middle of its underside, from the middle of the underside of its part (m). */
  at?: Vec3;
  /** There is another one on the other side of that middle: front and back for 'x', left and right for 'y'. */
  twice?: 'x' | 'y' | 'xy';
  color?: string;
  look?: Look;
}

export interface PartData {
  label?: string;
  /** How long, wide and high it is, and where the middle of its underside is on the whole (m). */
  size: Vec3;
  at: Vec3;
  /** In kilograms. */
  mass: number;
  /** Where its outside is, when that isn't plain from where it sits, and where on it a gripper has it, measured as `at` of a shape is. */
  side?: Side;
  hold?: Vec3;
  by?: 'glue';
  /** What has to be done before it goes on, when that is more than the body. */
  after?: readonly string[];
  /** What it is made up of; else it is one box. */
  shapes?: readonly ShapeData[];
  color?: string;
  look?: Look;
}

/** Rows of spots along edges of a part, through it and the one it lies on. */
export interface WeldData {
  part: string;
  to: string;
  edges: readonly Side[];
  /** From one spot to the next at the most (m). */
  every?: number;
}

export interface ProductData {
  name: string;
  /** What one and several are called in what the stage says. */
  one?: string;
  many?: string;
  parts: Readonly<Record<string, PartData>>;
  welds?: readonly WeldData[];
  /** The order of the line: parts by their names, and 'welded', 'primed', 'painted' and 'checked' for what is done to the whole. */
  steps?: readonly string[];
  /** Parts that one conveyor brings by turns, by a name for them; beside all that goes on from one side and each part alone, which it can bring anyway. */
  sets?: Readonly<Record<string, readonly string[]>>;
  /** What it is painted in, by turns. */
  colors?: readonly ColourId[];
}
