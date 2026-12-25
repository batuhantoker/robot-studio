/** Lowest world z of geoms: exact for primitives, bounding box for meshes. */
import type { MjData, MjModel } from '@mujoco/mujoco';
import { GEOM } from '../runtime/arrays';

type Num = ArrayLike<number>;
interface Shapes { type: Num; size: Num; box: Num }

/** They stay as they are, and each look into the engine's memory is slow. */
const known = new WeakMap<MjModel, Shapes>();

function shapesOf(model: MjModel): Shapes {
  const { geom_type, geom_size, geom_aabb } = model as unknown as { geom_type: Num; geom_size: Num; geom_aabb: Num };
  const shapes = { type: Array.from(geom_type), size: Array.from(geom_size), box: Array.from(geom_aabb) };
  known.set(model, shapes);
  return shapes;
}

/** That of any geom at the current kinematics: to be asked for again once they have changed. */
export function lowestOf(model: MjModel, data: MjData): (geom: number) => number {
  const { type, size, box } = known.get(model) ?? shapesOf(model), { geom_xpos: at, geom_xmat: turn } = data as unknown as { geom_xpos: Num; geom_xmat: Num };
  return (g) => {
    // Row 2 of the rotation: the world-z component of each local axis.
    const z = at[3 * g + 2], r = [turn[9 * g + 6], turn[9 * g + 7], turn[9 * g + 8]], [s0, s1, s2] = [size[3 * g], size[3 * g + 1], size[3 * g + 2]];
    switch (type[g]) {
      case GEOM.sphere: return z - s0;
      case GEOM.capsule: return z - Math.abs(r[2]) * s1 - s0;
      case GEOM.cylinder: return z - Math.abs(r[2]) * s1 - s0 * Math.sqrt(Math.max(0, 1 - r[2] * r[2]));
      case GEOM.box: return z - Math.abs(r[0]) * s0 - Math.abs(r[1]) * s1 - Math.abs(r[2]) * s2;
      case GEOM.ellipsoid: return z - Math.hypot(r[0] * s0, r[1] * s1, r[2] * s2);
    }
    return r.reduce((low, v, i) => low + v * box[6 * g + i] - Math.abs(v) * box[6 * g + 3 + i], z);
  };
}
