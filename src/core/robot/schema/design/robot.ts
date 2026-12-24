/**
 * Per-robot CAD data: how a chain is dressed, never how it moves. Every field is optional;
 * whatever is absent is planned from the kinematics, so a robot with no design still gets castings.
 * Distances are metres. Points are relative to the joint origin the body rides, at the zero pose.
 */
import type { Vec3 } from '../../../math/linear/vec';
import type { BodyDesign } from './body';
import type { JointDesign } from './joint';

export type Finish = 'paint' | 'plastic' | 'aluminium' | 'steel' | 'anodized' | 'rubber';

export interface PaintDesign {
  /** sRGB hex. */
  color: string;
  finish?: Finish;
  /** Overrides the finish's own: a satin robot under studio light clips at the finish's gloss. */
  roughness?: number;
  clearcoat?: number;
}

/** A flexible conduit between two bodies, arching up from both and re-formed as they move. Points are relative to each body's joint origin. */
export interface ConduitDesign {
  start: { link: string; at: Vec3 };
  end: { link: string; at: Vec3 };
  r: number;
  /** How far the arch's control points stand above its ends. */
  rise: number;
  paint?: string;
}

export interface RobotDesign {
  /** Where the numbers came from; shown nowhere, kept so they can be traced. */
  source?: string;
  paint?: Record<string, PaintDesign>;
  joints?: Record<string, JointDesign>;
  /** By link name: the body that rides that link's joint. */
  links?: Record<string, BodyDesign>;
  base?: BodyDesign;
  /** The lengthwise section, for an arm whose links sit off its middle plane. */
  section?: SectionDesign;
  conduit?: ConduitDesign;
  /** The chain just ends: no flange, no tool. */
  bare?: boolean;
}

/** Where the lengthwise cut lies, on the camera's side of the middle plane. */
export interface SectionDesign {
  at: number;
}
