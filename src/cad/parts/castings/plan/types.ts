/** What a chain's plan says: its joints, the side each body has on them, and the flange it ends on. Coordinates are the zero pose. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { DriveDesign } from '../../../../core/robot/schema/design/joint';
import type { LinkSpec } from '../../../../core/robot/schema/types';

export interface Side {
  radius: number;
  depth: number;
  /** Bulge centre along the axis, from the joint origin. */
  centre: number;
  waist: number;
  fork?: number;
}

/** A rack on the bar, driven from the guide through a wheel and worm by a motor lying alongside. Offsets are along `side`, spans along the axis. */
export interface SlideDrive {
  /** Height of the rack above the bar, and its half width. */
  rack: number;
  rackWidth: number;
  wheel: number;
  worm: number;
  motor: number;
  /** Length of the motor. */
  length: number;
  /** Where the wheel sits along the axis, and which way the motor lies from it. */
  at: number;
  away: 1 | -1;
  wheelAt: number;
  wormAt: number;
  /** Radius of the pod round the motor, and its span along the axis. */
  pod: number;
  span: [number, number];
}

/** A bar on one body through a guide on the other. Spans run along the joint axis from the joint origin, each in the frame of the body that holds it. */
export interface Slide {
  form: 'rail' | 'quill';
  r: number;
  square: boolean;
  side: Vec3;
  outer: number;
  guide: [number, number];
  bar: [number, number];
  stroke: [number, number];
  /** The end of a rail that stands on its parent. */
  foot: 0 | 1;
  free: boolean;
  drive: SlideDrive | null;
  /** How far it opens when exploded. */
  opens: number;
  cut?: number;
  paint?: string;
}

export interface Joint {
  index: number;
  link: LinkSpec;
  /** Roll: the link runs along the axis. Hinge: across it. Slide: a bar through a guide. Module: hardware of its own. Virtual: none at all. */
  kind: 'roll' | 'hinge' | 'slide' | 'module' | 'virtual';
  origin: Vec3;
  /** Unit, from the parent's side to the child's. */
  axis: Vec3;
  /** Interface along `axis`, from `origin`. */
  plane: number;
  parent: Side;
  child: Side;
  drive?: DriveDesign;
  slide?: Slide;
}

export interface Plan {
  joints: Joint[];
  /** Interface between the last body and the tool. */
  flange: { at: Vec3; normal: Vec3; radius: number };
  /** No flange to end on. */
  bare: boolean;
  /** Clear space left at every interface. */
  gap: number;
}
