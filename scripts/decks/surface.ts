/** A robot at home seen from above: how high its top is over every cell of a grid, and whose part that is. */
import type { Object3D } from 'three';
import { solids, vertexArray } from '@/cad/common/lowest';
import type { Vec3 } from '@/core/math/linear/vec';

export const CELL = 0.002;
/** Cosine of the steepest slope that still counts as level (7 degrees). */
const LEVEL = 0.9925;
/** Heights closer than this are the same (m). */
const SAME = 1e-5;

export interface Surface {
  nx: number;
  ny: number;
  /** The low corner of cell (0, 0), x ahead and y to the left. */
  x0: number;
  y0: number;
  /** World height of the highest thing over each cell, -Infinity where there is nothing. */
  top: Float32Array;
  level: Uint8Array;
  /** The module a cell's top belongs to, as an index into `modules`. */
  part: Int16Array;
  modules: string[];
}

export interface Triangles {
  module: string;
  /** x ahead, y left, z up, nine numbers a triangle. */
  xyz: Float64Array;
}

/** Every drawn triangle with the module it belongs to, turned so x is the way the robot drives. */
export function trianglesOf(root: Object3D, forward: Vec3): Triangles[] {
  const [c, s] = forward;
  return solids(root).map(({ mesh }) => {
    const { array: a, stride, offset, count } = vertexArray(mesh);
    const e = mesh.matrixWorld.elements, index = mesh.geometry.index;
    const n = index ? index.count : count, xyz = new Float64Array(3 * n);
    for (let i = 0; i < n; i++) {
      const k = offset + (index ? index.getX(i) : i) * stride;
      const [u, v, w] = [a[k], a[k + 1], a[k + 2]];
      const x = e[0] * u + e[4] * v + e[8] * w + e[12], y = e[1] * u + e[5] * v + e[9] * w + e[13];
      xyz[3 * i] = c * x + s * y;
      xyz[3 * i + 1] = c * y - s * x;
      xyz[3 * i + 2] = e[2] * u + e[6] * v + e[10] * w + e[14];
    }
    let g: Object3D | null = mesh;
    while (g && !g.userData.module) g = g.parent;
    return { module: (g?.userData.module as string) ?? '', xyz };
  });
}

export function boundsOf(parts: Triangles[]): { lo: Vec3; hi: Vec3 } {
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const { xyz } of parts) {
    for (let i = 0; i < xyz.length; i++) {
      const k = i % 3;
      if (xyz[i] < lo[k]) lo[k] = xyz[i];
      if (xyz[i] > hi[k]) hi[k] = xyz[i];
    }
  }
  return { lo, hi };
}

export function surfaceOf(parts: Triangles[]): Surface {
  const { lo, hi } = boundsOf(parts);
  const x0 = lo[0] - CELL, y0 = lo[1] - CELL;
  const nx = Math.ceil((hi[0] - x0) / CELL) + 1, ny = Math.ceil((hi[1] - y0) / CELL) + 1;
  const top = new Float32Array(nx * ny).fill(-Infinity), level = new Uint8Array(nx * ny), part = new Int16Array(nx * ny).fill(-1);
  const modules = [...new Set(parts.map((p) => p.module))];
  const put = (i: number, j: number, z: number, flat: number, m: number) => {
    const k = i * ny + j;
    if (z < top[k] - SAME) return;
    // The rim of a flat face is also the rim of the wall below it.
    level[k] = z > top[k] + SAME ? flat : level[k] | flat;
    top[k] = Math.max(top[k], z);
    part[k] = m;
  };
  for (const { module, xyz: t } of parts) {
    const m = modules.indexOf(module);
    for (let q = 0; q < t.length; q += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.subarray(q, q + 9);
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const n = ux * vy - uy * vx, size = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, n);
      const flat = size > 0 && Math.abs(n) > LEVEL * size ? 1 : 0;
      if (Math.abs(n) > 1e-12) {
        const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / CELL - 0.5)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / CELL - 0.5));
        const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - y0) / CELL - 0.5)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - y0) / CELL - 0.5));
        for (let i = i0; i <= i1; i++) {
          const px = x0 + (i + 0.5) * CELL - ax;
          for (let j = j0; j <= j1; j++) {
            const py = y0 + (j + 0.5) * CELL - ay;
            const f = (px * vy - py * vx) / n, g = (ux * py - uy * px) / n;
            if (f >= -1e-9 && g >= -1e-9 && f + g <= 1 + 1e-9) put(i, j, az + f * uz + g * vz, flat, m);
          }
        }
      }
      // Walls and thin edges fall between the cells' middles, so every edge is walked as well.
      for (let s = 0; s < 3; s++) {
        const [px, py, pz] = [t[q + 3 * s], t[q + 3 * s + 1], t[q + 3 * s + 2]], o = q + 3 * ((s + 1) % 3);
        const dx = t[o] - px, dy = t[o + 1] - py, dz = t[o + 2] - pz, steps = Math.ceil(Math.hypot(dx, dy) / CELL) || 1;
        for (let k = 0; k <= steps; k++) {
          const f = k / steps;
          put(Math.floor((px + f * dx - x0) / CELL), Math.floor((py + f * dy - y0) / CELL), pz + f * dz, flat, m);
        }
      }
    }
  }
  return { nx, ny, x0, y0, top, level, part, modules };
}
