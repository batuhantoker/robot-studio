/** How a joint is made: the castings either side of its interface, its motor, or the bar it slides on. */
import type { Vec3 } from '../../../math/linear/vec';

/** One side of a joint: the casting that stops at its interface. */
export interface SideDesign {
  /** Radius of the flat interface. */
  radius?: number;
  /** How far a knuckle bulges from `centre` along the joint axis. */
  depth?: number;
  /** Where the bulge is centred on the axis, from the joint origin; the interface when absent. */
  centre?: number;
  /** Radius of the neck where it leaves a knuckle. */
  waist?: number;
  /** A fork: the open span across the interface. Only that span is cleared, so a far plate beyond it stays. */
  fork?: number;
}

/** Where a joint's motor sits, when not simply astride the interface. */
export interface DriveDesign {
  /** The body that holds the stator; the parent when absent. */
  in?: 'parent' | 'child';
  /** Puts the whole drive inside that body, its middle here on the axis from the joint origin, with a shaft out through the interface. */
  centre?: number;
  radius?: number;
  /** Radius of that shaft. */
  shaft?: number;
  /** How far the joint opens when exploded, for knuckles too shallow to say. */
  opens?: number;
  /** Opens this way, in the child's frame, not along the axis: a fork lifts off what it straddles. */
  along?: Vec3;
  /** In section, the drive is cut this much nearer the camera: for a drive that lies off the common plane. */
  cut?: number;
}

/** A prismatic joint: a bar on one body running through a guide on the other. Spans are along the joint axis. */
export interface SlideDesign {
  /** Rail: the bar stays on the parent and a carriage on the child rides it. Quill: the bar rides the child, through a guide on the parent. */
  form?: 'rail' | 'quill';
  /** Half width of the bar. */
  r?: number;
  /** A square bar and guide rather than round ones. */
  square?: boolean;
  /** Which way the rack faces, and the motor's pod beside it. A section shows the drive when this lies in its plane. */
  side?: Vec3;
  /** Half width of the guide. */
  outer?: number;
  /** Length of the guide. */
  guide?: number;
  /** Middle of the guide, from the joint origin in the frame of the body that holds it. */
  centre?: number;
  /** Quill: where the bar ends at the child, from the child's frame. */
  front?: number;
  /** Quill: where its other end is, from the child's frame. */
  back?: number;
  /** Rail: its parent is shaped by hand to hold it, so the rail adds nothing to that body and no seat is cut. */
  free?: boolean;
  /** False when the robot's own `inside` hardware drives it instead of the rack, worm and motor. */
  drive?: boolean;
  /** Where the wheel meets the rack, along the axis, when not centred on the guide. */
  wheel?: number;
  /** Which way along the axis the motor lies from the wheel. */
  away?: 1 | -1;
  /** Radius of the motor. */
  motor?: number;
  /** In section, the bar and drive are cut this much nearer the camera: for a slide that lies off the common plane. */
  cut?: number;
  /** Rail: its span, when it runs on past what its carriage needs to reach what holds it. */
  bar?: [number, number];
  /** How far it opens when exploded, when clearing its guide is not what is wanted. */
  opens?: number;
  /** Key into `paint` for the bar. */
  paint?: string;
}

export interface JointDesign {
  /** Interface plane along the joint axis, from the joint origin. */
  seat?: number;
  /** A hinge however the link runs: an elbow's sideways offset can outgrow the link and read as a roll. */
  hinge?: boolean;
  /** A flat seat however the link runs: stacked arms like a SCARA's turn on a plane across their whole width. */
  roll?: boolean;
  /** Puts the child on the other side of the interface, for a link that doubles back across it. */
  flip?: boolean;
  radius?: number;
  parent?: SideDesign;
  child?: SideDesign;
  drive?: DriveDesign;
  slide?: SlideDesign;
  /** No hardware: the body simply moves, as a mobile base does over the floor. */
  virtual?: boolean;
  /** A plain pin, drawn by the bodies' own shapes: nothing drives it, and its parent still stands. */
  pin?: boolean;
}
