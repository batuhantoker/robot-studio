/** The convex hull of a cloud of points, in as few corners as its shape needs. */
import { type Vec3, cross, norm, normalize, perpendicular, sub } from '../../math/linear/vec';

/** A triangle of the hull so far, and the points beyond it. */
interface Face {
  corners: [number, number, number];
  /** Its plane; the normal is not unit length. */
  x: number;
  y: number;
  z: number;
  d: number;
  /** How far out a point may stay; how far out the furthest one is, and which. */
  slack: number;
  top: number;
  far: number;
  out: number[];
}

/** Steps along each axis. On whole numbers this small, which side of a plane a point is on comes out exact. */
const GRID = 65535;
/** Thinner than this (m) a cloud gets some thickness: MuJoCo takes no mesh without an inside. */
const THIN = 0.0005;

/** Axes along which a cloud is long, wide and thin, and three of its points that are far apart. */
function frameOf(p: Float32Array): { axes: Vec3[]; ids: number[] } {
  const at = (i: number): Vec3 => [p[i], p[i + 1], p[i + 2]], [ox, oy, oz] = at(0);
  const furthest = (score: (x: number, y: number, z: number) => number) => {
    let best = -1, id = 0;
    for (let i = 0; i < p.length; i += 3) {
      const s = score(p[i] - ox, p[i + 1] - oy, p[i + 2] - oz);
      if (s > best) {
        best = s;
        id = i;
      }
    }
    return id;
  };
  const b = furthest((x, y, z) => x * x + y * y + z * z), [ux, uy, uz] = sub(at(b), at(0));
  const c = furthest((x, y, z) => (uy * z - uz * y) ** 2 + (uz * x - ux * z) ** 2 + (ux * y - uy * x) ** 2);
  const long: Vec3 = b ? normalize([ux, uy, uz]) : [1, 0, 0], up = cross(long, sub(at(c), at(0)));
  const thin = norm(up) > 1e-9 ? normalize(up) : perpendicular(long);
  return { axes: [long, cross(thin, long), thin], ids: [0, b / 3, c / 3] };
}

/** Numbers of the points round a cloud on whole steps; those that stand out by less than `within` of its extent are left out. */
function quickhull(g: Float64Array, [a, b, c, d]: number[], within: number): Set<number> {
  const n = g.length / 3;
  const face = (a: number, b: number, c: number): Face => {
    const ax = g[3 * a], ay = g[3 * a + 1], az = g[3 * a + 2];
    const ux = g[3 * b] - ax, uy = g[3 * b + 1] - ay, uz = g[3 * b + 2] - az;
    const vx = g[3 * c] - ax, vy = g[3 * c + 1] - ay, vz = g[3 * c + 2] - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const slack = within * GRID * Math.sqrt(x * x + y * y + z * z);
    return { corners: [a, b, c], x, y, z, d: x * ax + y * ay + z * az, slack, top: slack, far: -1, out: [] };
  };
  const above = (f: Face, i: number) => f.x * g[3 * i] + f.y * g[3 * i + 1] + f.z * g[3 * i + 2] - f.d;
  /** Each point goes to the first face it is beyond. */
  const share = (ids: ArrayLike<number>, faces: Face[]) => {
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k], x = g[3 * i], y = g[3 * i + 1], z = g[3 * i + 2];
      for (let j = 0; j < faces.length; j++) {
        const f = faces[j], h = f.x * x + f.y * y + f.z * z - f.d;
        if (h <= f.slack) continue;
        f.out.push(i);
        if (h > f.top) {
          f.top = h;
          f.far = i;
        }
        break;
      }
    }
  };
  const hull = new Set<Face>(), beside = new Map<number, Face>();
  const add = (f: Face) => {
    hull.add(f);
    f.corners.forEach((i, k) => beside.set(i * n + f.corners[(k + 1) % 3], f));
  };
  const [p, q] = above(face(a, b, c), d) > 0 ? [b, a] : [a, b];
  const first = [face(p, q, c), face(q, p, d), face(c, q, d), face(p, c, d)], all = new Uint32Array(n);
  for (let i = 0; i < n; i++) all[i] = i;
  first.forEach(add);
  share(all, first);
  // A Set also visits what is added on the way.
  for (const f of hull) {
    if (f.far < 0) continue;
    const seen = new Set([f]), cone: Face[] = [];
    for (const { corners } of seen) corners.forEach((i, k) => {
      const j = corners[(k + 1) % 3], next = beside.get(j * n + i)!;
      if (seen.has(next)) return;
      if (above(next, f.far) > 0) seen.add(next);
      else cone.push(face(i, j, f.far));
    });
    for (const s of seen) {
      hull.delete(s);
      share(s.out, cone);
    }
    cone.forEach(add);
  }
  return new Set([...hull].flatMap((f) => f.corners));
}

/** The cloud four times over, each a little to another side. */
function thicken(points: Float32Array): Float32Array {
  const k = 0.51 * THIN;
  return Float32Array.from([[k, k, k], [k, -k, -k], [-k, k, -k], [-k, -k, k]].flatMap((o) => Array.from(points, (v, i) => v + o[i % 3])));
}

/** The corners of a cloud's convex hull, without those that stand out of the rest by less than about `out` (m). */
export function extremes(points: Float32Array, out: number): Float32Array {
  if (!points.length) return points;
  const { axes: [u, v, w], ids } = frameOf(points), g = new Float64Array(points.length), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.length; i += 3) {
    const x = points[i], y = points[i + 1], z = points[i + 2];
    g[i] = u[0] * x + u[1] * y + u[2] * z;
    g[i + 1] = v[0] * x + v[1] * y + v[2] * z;
    g[i + 2] = w[0] * x + w[1] * y + w[2] * z;
    for (let k = 0; k < 3; k++) {
      if (g[i + k] < lo[k]) lo[k] = g[i + k];
      if (g[i + k] > hi[k]) hi[k] = g[i + k];
    }
  }
  const spans = hi.map((h, k) => h - lo[k]);
  if (Math.min(...spans) < THIN) return extremes(thicken(points), out);
  // Each axis has the same number of steps, so a thin plate keeps its thickness, whatever its angle.
  for (let i = 0; i < g.length; i += 3) for (let k = 0; k < 3; k++) g[i + k] = (((g[i + k] - lo[k]) * GRID) / spans[k] + 0.5) | 0;
  // The first three lie in one layer, and the fourth on the far side of the cloud.
  const side = g[2] > GRID / 2 ? 0 : GRID;
  let top = 2;
  while (g[top] !== side) top += 3;
  const kept = quickhull(g, [...ids, (top - 2) / 3], Math.min(0.02, out / Math.max(...spans)));
  return Float32Array.from([...kept].flatMap((i) => [points[3 * i], points[3 * i + 1], points[3 * i + 2]]));
}
