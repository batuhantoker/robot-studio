/** The vector arithmetic a hand's frames are worked out with. */
import { type Mat3, matVec } from '../../../../../core/math/linear/mat3';
import type { Transform } from '../../../../../core/math/linear/transform';
import type { Vec3 } from '../../../../../core/math/linear/vec';

export const local = (T: Transform, v: Vec3): Vec3 => {
  const r = matVec(T.R, v);
  return [T.p[0] + r[0], T.p[1] + r[1], T.p[2] + r[2]];
};
export const unit = (a: Vec3): Vec3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
export const mean = (vs: Vec3[]): Vec3 => [0, 1, 2].map((k) => vs.reduce((s, v) => s + v[k], 0) / Math.max(vs.length, 1)) as Vec3;
export const basis = (a: Vec3, b: Vec3, c: Vec3): Mat3 => [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];
