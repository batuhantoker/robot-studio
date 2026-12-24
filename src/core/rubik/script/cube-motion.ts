/** How the cube itself moves in a beat, and the solid shape it makes on the way. */
import type { Vec3 } from '../../math/linear/vec';
import { type Mat3, apply, rotation } from '../pieces';
import { type Beat, progress } from '../timeline';
import { A, HALF, TOP } from './layout';

/** The cube's own motion in a beat: how a point riding the cube, or its top layer, moves at `phase`. */
export function bodyMotion(kind: Beat['kind'], phase: number): { cube: (p: Vec3) => Vec3; layer: (p: Vec3) => Vec3 } {
  const f = progress(kind, phase);
  const turn = (R: Mat3, lift = 0) => (p: Vec3): Vec3 => {
    const q = apply(R, p);
    return [q[0], q[1], q[2] + lift];
  };
  const still = (p: Vec3) => p;
  const quarter = (f * Math.PI) / 2;
  switch (kind) {
    case 'cw': return { cube: still, layer: turn(rotation([0, 0, 1], -quarter)) };
    case 'ccw': return { cube: still, layer: turn(rotation([0, 0, 1], quarter)) };
    case 'yawL': return { cube: turn(rotation([0, 0, 1], quarter)), layer: still };
    case 'yawR': return { cube: turn(rotation([0, 0, 1], -quarter)), layer: still };
    case 'flipFar':
    case 'flipNear': {
      const R = rotation([1, 0, 0], kind === 'flipFar' ? quarter : -quarter);
      const lift = HALF * (Math.cos(quarter) + Math.sin(quarter) - 1);
      return { cube: turn(R, lift), layer: turn(R, lift) };
    }
    default: return { cube: still, layer: still };
  }
}

/** The cube's solid shape at `phase` as boxes (centre, rotation, half sizes), hand frame: the turning top separate. */
export function cubeBoxes(kind: Beat['kind'], phase: number): { c: Vec3; R: Mat3; half: Vec3 }[] {
  const f = progress(kind, phase), quarter = (f * Math.PI) / 2;
  if (kind === 'cw' || kind === 'ccw') {
    const I = rotation([0, 0, 1], 0);
    return [
      { c: [0, 0, -A / 3], R: I, half: [A, A, (2 * A) / 3] },
      { c: [0, 0, TOP], R: rotation([0, 0, 1], kind === 'cw' ? -quarter : quarter), half: [A, A, A / 3] },
    ];
  }
  const m = bodyMotion(kind, phase);
  const c = m.cube([0, 0, 0]);
  const R = kind === 'yawL' || kind === 'yawR'
    ? rotation([0, 0, 1], (kind === 'yawL' ? 1 : -1) * quarter)
    : kind === 'flipFar' || kind === 'flipNear' ? rotation([1, 0, 0], (kind === 'flipFar' ? 1 : -1) * quarter) : rotation([0, 0, 1], 0);
  return [{ c, R, half: [A, A, A] }];
}
