/** A place to work in: what stands where on the stage's floor. Plain data in metres and radians, z up. */
import type { OwnGoods } from './loose/data';
import type { Owns } from './products/own/data';

/** On the floor, as a robot's base has it. */
export interface Spot {
  x: number;
  y: number;
  yaw: number;
}

/** Upright at a height; `tilt` lifts its front and `roll` its left side, as on a slope. */
export interface Pose extends Spot {
  z: number;
  tilt?: number;
  roll?: number;
}

export type Setting = number | string | boolean;
export type Settings = Readonly<Record<string, Setting>>;

/** Corners on the floor: of a fence, a lane, the round someone walks. */
export type Path = readonly (readonly [number, number])[];

export interface Item {
  /** Its kind and a number, as in `belt-3`; no two on a site are the same. */
  id: string;
  kind: string;
  at: Spot;
  /** What differs from how its kind comes. */
  set: Settings;
  /** Only when the user has given it one. */
  name?: string;
  /** In its own frame, for the kinds that are drawn by their corners. */
  path?: Path;
}

/** A robot that works here. */
export interface Placement {
  /** Of its place on the stage. Unlike an item's id it has no number after a dash. */
  key: string;
  /** What it is in the library; without it this is a place kept for a robot. */
  entry?: string;
  at: Spot;
  /** Its tool, its job and the height it stands at, as `PLACE` reads them; whatever robot comes to stand here takes them over. */
  set?: Settings;
}

export interface Site {
  id: string;
  name: string;
  /** Their order makes no difference to how they stand, join or run. */
  items: readonly Item[];
  /** Without it the site takes the robots that are there. */
  robots?: readonly Placement[];
  /** What its lines can build beside the ready-made ones. */
  products?: Owns;
  /** What lies loose on it beside the goods that come with the studio. */
  goods?: OwnGoods;
}
