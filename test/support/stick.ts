import type { Placed } from '@/app/collision/stage';
import { rodrigues } from '@/core/math/linear/mat3';
import { matToQuat } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';

/** A robot that is a stick, 1 m long and 6 cm thick, that lies along x with its tip at the origin of its body, which is at `p` and turned by `yaw`. Its joints, if it is given any, slide it along x, y and z. */
export function stick(p: Vec3, yaw = 0, base = 'fixed', at: Vec3 = [0, 0, 0]): Placed {
  const corners = [-1, 0].flatMap((x) => [-0.03, 0.03].flatMap((y) => [-0.03, 0.03].flatMap((z) => [x, y, z])));
  const faces = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  const part = { body: 1, module: 'm', places: [[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]], mesh: () => ({ vertices: corners, faces }) };
  const frames = (q: readonly number[]) => ({ xpos: Float64Array.from([0, 0, 0, ...p.map((v, k) => v + (q[k] ?? 0))]), xquat: Float64Array.from([1, 0, 0, 0, ...matToQuat(rodrigues([0, 0, 1], yaw))]) });
  return { key: 'main', q: [], body: null, running: false, at: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: at }, session: { base, assembly: { drawn: [part], modules: [{ id: 'm', label: 'stick' }] }, collision: { frames } } } as unknown as Placed;
}
