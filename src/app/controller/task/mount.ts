/** What a base under the arm asks of pick and place: which way to work, and the room the base takes itself. */
import { ARM } from '../../../cad/assembly/mjcf/attach';
import { type Mat3, matVec } from '../../../core/math/linear/mat3';
import type { Vec3 } from '../../../core/math/linear/vec';
import { type P2, convexHull, hullCandidates, offsetPolygon } from '../../../core/math/planar/hull';
import type { TaskObject } from '../../../core/task/types';
import { ModelHandle } from '../../../physics/model/handle';
import { GEOM, OBJ, arrays } from '../../../physics/runtime/arrays';
import { bodyFor } from '../../robots/body';
import { type RobotSession, syncModel } from '../../robots/session';

/** Air between the base and what stands beside it or is carried past it (m). */
const GAP = 0.03;

export interface Mount {
  /** Headings to work towards (rad), best first: ahead of the base, on its right where the camera starts, on its left. */
  sides: number[];
  /** For an arm that cannot turn to any of them. */
  behind: number;
  /** The base from above, without the arm, and how high it stands (m). */
  outline: P2[];
  top: number;
}

/** Half extents of a primitive along its own axes. */
function halfSize(type: number, [a, b, c]: Vec3): Vec3 {
  if (type === GEOM.box || type === GEOM.ellipsoid) return [a, b, c];
  return [a, a, type === GEOM.sphere ? a : type === GEOM.capsule ? a + b : b];
}

/** All the robot has at home but the arm, whose bodies are named so in a build. */
export function baseShape(s: RobotSession): Pick<Mount, 'outline' | 'top'> {
  // Posed on data of its own: a simulation may be running on the session's.
  const { mj, model } = s.handle, own = new ModelHandle(mj, model, new mj.MjData(model));
  syncModel({ ...s, handle: own }, s.home);
  const m = arrays(model), d = own.data as unknown as { geom_xpos: Float64Array; geom_xmat: Float64Array };
  const flat: number[] = [];
  let top = -Infinity;
  for (let g = 0; g < m.ngeom; g++) {
    const type = m.geom_type[g];
    if (type === GEOM.plane || type === GEOM.hfield || s.handle.name(OBJ.body, m.geom_bodyid[g]).startsWith(ARM)) continue;
    const R = Array.from(d.geom_xmat.subarray(9 * g, 9 * g + 9)) as Mat3;
    const put = (v: Vec3) => {
      const [x, y, z] = matVec(R, v);
      flat.push(d.geom_xpos[3 * g] + x, d.geom_xpos[3 * g + 1] + y);
      top = Math.max(top, d.geom_xpos[3 * g + 2] + z);
    };
    if (type === GEOM.mesh) {
      const mesh = m.geom_dataid[g], from = 3 * m.mesh_vertadr[mesh], to = from + 3 * m.mesh_vertnum[mesh];
      for (let i = from; i < to; i += 3) put([m.mesh_vert[i], m.mesh_vert[i + 1], m.mesh_vert[i + 2]]);
    } else {
      const [a, b, c] = halfSize(type, [m.geom_size[3 * g], m.geom_size[3 * g + 1], m.geom_size[3 * g + 2]]);
      for (const x of [-a, a]) for (const y of [-b, b]) for (const z of [-c, c]) put([x, y, z]);
    }
  }
  own.data.delete();
  return { outline: convexHull(hullCandidates(flat)), top };
}

/** Nothing for an arm that stands on its own foot. */
export function mountOf(s: RobotSession, limb: number): Mount | undefined {
  if (s.limbs[limb].role !== 'arm') return undefined;
  const { forward } = bodyFor(s), ahead = Math.atan2(forward[1], forward[0]);
  return { ...baseShape(s), sides: [ahead, ahead - Math.PI / 2, ahead + Math.PI / 2], behind: ahead + Math.PI };
}

/** The base stands over or in the ground an object needs with `share` of its width to either side. */
function over({ outline }: Mount, [x, y]: Vec3, { size }: TaskObject, share: number): boolean {
  const poly = offsetPolygon(outline, share * Math.hypot(size[0], size[1]) + GAP);
  return poly.every(([ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
  });
}

/** Nothing can stand there, on the floor or on a stand of its own. */
export const covers = (m: Mount | undefined, p: Vec3, o: TaskObject): boolean => !!m && over(m, p, o, 0.75);

/** An object carried there, `p` its middle, would run into the base. */
export const meets = (m: Mount, p: Vec3, o: TaskObject): boolean => p[2] - o.size[2] / 2 < m.top + GAP / 2 && over(m, p, o, 0.5);

/** Clearance over an object set down at `z` that takes it across the base (m). */
export const liftOver = (m: Mount, z: number, o: TaskObject): number => m.top + GAP - z - o.size[2];
