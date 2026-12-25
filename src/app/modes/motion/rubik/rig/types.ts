/** A hand as the cube choreography needs it: its fingers and what moves them, its palm, and the cube that suits it. */
import type { Limb } from '../../../../../core/chain/limbs/types';
import type { ChainFrames } from '../../../../../core/chain/model/types';
import type { Mat3 } from '../../../../../core/math/linear/mat3';
import type { Transform } from '../../../../../core/math/linear/transform';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import type { MotorMap } from '../../../../../core/prosthesis/motors';
import type { Columns, Finger } from '../../../../../core/rubik/script/layout';

export interface RigFinger {
  role: Finger;
  limb: Limb;
  /** Chain index of the first joint this finger owns: its knuckle, or the thumb's base. */
  knuckle: number;
  /** The fingertip point that touches the cube, and the fingertip's far end. */
  pad(fr: ChainFrames): Vec3;
  end(fr: ChainFrames): Vec3;
  padRadius: number;
  linkRadius: number;
}

export interface HandRig {
  map: MotorMap;
  q0: number[];
  fingers: RigFinger[];
  /** Fingers moved by the same motors are solved together (a synergy closes them all at once). */
  groups: { fingers: number[]; motors: number[] }[];
  /** Motor values between beats before the cradle is solved: the open grip, the wrist held where it is. */
  open: number[];
  /** The palm in the model frame for joint vector `q`; the model frame itself for a hand with no wrist. */
  palmFrame(q: number[]): Transform;
  /** The hand frame in the palm frame: e1 thumb side, e2 towards the fingertips, e3 out of the palm, origin at the cube. */
  hand: Transform;
  /** The palm's own axes in the palm frame (the hand frame before any rest tilt), for laying the hand palm up. */
  axes: Mat3;
  /** Cube edge over the 57 mm the choreography is written for. */
  scale: number;
  /** Each finger's knuckle sideways in the hand frame, at that 57 mm scale and as a right hand: where it can press. */
  columns: Columns;
  /** Thumb on the −e1 side: a left hand, which plays every beat mirrored. */
  mirror: boolean;
  /** The Shadow hands keep their measured thumb spots; any other hand's are found by probing its thumb. */
  tuned: boolean;
  /** Whether a joint vector touches itself, by the model's own collision geometry. */
  touches(q: number[]): boolean;
  ceiling: Map<number, number>;
  posture: Map<number, number>;
}
