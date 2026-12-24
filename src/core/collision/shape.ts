/** A convex piece of what is drawn of a robot, riding one of its bodies. */
import type { Transform } from '../math/linear/transform';

export interface BodyShape {
  /** What contacts call the part it belongs to. */
  part: string;
  body: number;
  /** Where it is on the body right now, when it moves there by itself; pieces that move as one share the function. */
  on?: () => Transform;
  /** Corners of its hull, xyz after xyz. */
  points: Float32Array;
}
