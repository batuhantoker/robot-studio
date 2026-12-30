/** How far off an outside is that is only known as a formula. Arms ask for that all the time, so it is worked out once for all places round it, on a grid. */
import type { Vec3 } from '../../math/linear/vec';

type Box = readonly [lo: Vec3, hi: Vec3];

/** How wide the cells of the grid are, and how far it goes past the box round the outside (m). */
const CELL = 0.06, ROUND = 0.6;

interface Grid {
  from: Vec3;
  size: Vec3;
  /** At its corners, those along x one after the other, then along y, then along z. */
  off: Float32Array;
}

function gridOf(outside: (p: Vec3) => number, [lo, hi]: Box): Grid {
  const from = lo.map((v) => v - ROUND) as Vec3, size = hi.map((v, k) => Math.ceil((v - lo[k] + 2 * ROUND) / CELL) + 1) as Vec3, [nx, ny, nz] = size, steps = [1, nx, nx * ny];
  const off = new Float32Array(nx * ny * nz).fill(1), far = new Float32Array(off.length).fill(Infinity), near = new Int32Array(off.length).fill(-1), points: number[] = [];
  const at = (x: number, y: number, z: number): Vec3 => [from[0] + x * CELL, from[1] + y * CELL, from[2] + z * CELL], past = Math.floor(ROUND / CELL) - 1;
  const each = (first: number, fn: (i: number, x: number, y: number, z: number) => void) => {
    for (let z = first; z < nz - first; z++) for (let y = first; y < ny - first; y++) for (let x = first, i = x + steps[1] * y + steps[2] * z; x < nx - first; x++, i++) fn(i, x, y, z);
  };
  const tries = (i: number, x: number, y: number, z: number, point: number) => {
    const a = from[0] + x * CELL - points[point], b = from[1] + y * CELL - points[point + 1], c = from[2] + z * CELL - points[point + 2], d = a * a + b * b + c * c;
    if (d < far[i]) { far[i] = d; near[i] = point; }
  };
  each(past, (i, x, y, z) => { off[i] = outside(at(x, y, z)); });
  // Where it cuts an edge of a cell is a point of it.
  each(past, (i, x, y, z) => {
    for (let k = 0; k < 3; k++) {
      const j = i + steps[k], [a, b] = [off[i], off[j]];
      if (a < 0 === b < 0) continue;
      const p = at(x, y, z), start = p[k], cut = a / (a - b), rest = outside((p[k] = start + cut * CELL, p)), more = rest < 0 === a < 0 ? cut + (1 - cut) * (rest / (rest - b)) : cut * (a / (a - rest));
      p[k] = start + more * CELL;
      points.push(...p);
      tries(i, x, y, z, points.length - 3);
      tries(j, x + Number(k === 0), y + Number(k === 1), z + Number(k === 2), points.length - 3);
    }
  });
  // From each corner of the grid once: every place asks those before it which point is nearest to them.
  for (const dz of [1, -1]) for (const dy of [1, -1]) for (const dx of [1, -1]) {
    for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      const x = dx > 0 ? a : nx - 1 - a, y = dy > 0 ? b : ny - 1 - b, z = dz > 0 ? c : nz - 1 - c, i = x + nx * (y + ny * z), one = a ? near[i - dx] : -1, two = b ? near[i - dy * nx] : -1, three = c ? near[i - dz * nx * ny] : -1;
      if (one !== near[i] && one >= 0) tries(i, x, y, z, one);
      if (two !== near[i] && two >= 0) tries(i, x, y, z, two);
      if (three !== near[i] && three >= 0) tries(i, x, y, z, three);
    }
  }
  return { from, size, off: far.map((d, i) => (off[i] < 0 ? -Math.sqrt(d) : Math.sqrt(d))) };
}

/** Less than 0 inside. Far off it is only how far the box round it is. */
export function measured(outside: (p: Vec3) => number, box: Box): (p: Vec3) => number {
  let grid: Grid | null = null;
  return ([px, py, pz]) => {
    const { from, size: [nx, ny, nz], off } = (grid ??= gridOf(outside, box)), u = (px - from[0]) / CELL, v = (py - from[1]) / CELL, w = (pz - from[2]) / CELL, x = Math.floor(u), y = Math.floor(v), z = Math.floor(w);
    if (x < 0 || y < 0 || z < 0 || x > nx - 2 || y > ny - 2 || z > nz - 2) return Math.hypot(...[px, py, pz].map((c, k) => Math.max(box[0][k] - c, c - box[1][k], 0)));
    const a = u - x, b = v - y, c = w - z, i = x + nx * (y + ny * z), along = (j: number) => (1 - a) * off[j] + a * off[j + 1], over = (j: number) => (1 - b) * along(j) + b * along(j + nx);
    return (1 - c) * over(i) + c * over(i + nx * ny);
  };
}
