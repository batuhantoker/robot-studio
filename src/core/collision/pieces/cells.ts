/** A surface on a coarse grid: which cells it passes through, and in which of them each of its points lies. */
import type { Surface } from './surface';

export interface Cells {
  /** Where it starts and how wide a cell is. In one list: V8 13.6 (Node 24, Chrome 136) can swap a lone number between results. */
  grid: [x: number, y: number, z: number, step: number];
  /** Column, row and layer of each cell the surface passes through, and a point of the surface in it. */
  ijk: Uint8Array;
  points: Float32Array;
  /** Per point of the surface, its cell in that list. */
  of: Uint16Array;
}

/** Cells along the longest side; one is no smaller than `LEAST` (m). */
export const ACROSS = 32;
const LEAST = 0.002;

export function cellsOf({ points: p, faces: f }: Surface): Cells {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) {
    const v = p[i + k];
    if (v < lo[k]) lo[k] = v;
    if (v > hi[k]) hi[k] = v;
  }
  // The grid reaches a hair beyond the surface, so that no rounding puts a point outside.
  const longest = Math.max(...hi.map((v, k) => v - lo[k])), hair = 1e-5 * longest, step = Math.max(LEAST, (longest + 3 * hair) / ACROSS), per = 1 / step;
  const [x0, y0, z0] = lo.map((v) => v - hair), [nx, ny, nz] = [x0, y0, z0].map((v, k) => Math.floor((hi[k] + hair - v) * per) + 1);
  const known = new Uint16Array(nx * ny * nz), ijk: number[] = [], points: number[] = [];
  const cellAt = (x: number, y: number, z: number): number => {
    const i = ((x - x0) * per) | 0, j = ((y - y0) * per) | 0, k = ((z - z0) * per) | 0, at = (i * ny + j) * nz + k;
    if (!known[at]) {
      ijk.push(i, j, k);
      known[at] = points.push(x, y, z) / 3;
    }
    return known[at] - 1;
  };
  const of = new Uint16Array(p.length / 3);
  for (let i = 0, at = 0; i < of.length; i++, at += 3) of[i] = cellAt(p[at], p[at + 1], p[at + 2]);
  // A large triangle also passes through cells that hold none of its corners.
  for (let t = 0; t < f.length; t += 3) {
    if (of[f[t]] === of[f[t + 1]] && of[f[t]] === of[f[t + 2]]) continue;
    const a = 3 * f[t], b = 3 * f[t + 1], c = 3 * f[t + 2];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const wx = vx - ux, wy = vy - uy, wz = vz - uz;
    const long = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz);
    if (long <= step * step) continue;
    const n = Math.ceil(Math.sqrt(long) * per);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) cellAt(p[a] + (ux * i + vx * j) / n, p[a + 1] + (uy * i + vy * j) / n, p[a + 2] + (uz * i + vz * j) / n);
  }
  return { grid: [x0, y0, z0, step], ijk: Uint8Array.from(ijk), points: Float32Array.from(points), of };
}
