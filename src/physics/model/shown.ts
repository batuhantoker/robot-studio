/** Shapes of a robot that are only looked at, kept beside its model: in there a box of the same extent stands for each. */
import type { Quat } from '../../core/math/linear/transform';
import type { Vec3 } from '../../core/math/linear/vec';

export interface Shown {
  /** By geom: which of the meshes it shows, and where on its body. */
  geoms: ReadonlyMap<number, { mesh: number; size: Vec3; pos: Vec3; quat: Quat }>;
  /** Their numbers go on from the model's own meshes. */
  meshes: readonly { name: string; vertices: Float32Array; faces: Uint32Array }[];
}
