/** Folds in cloth and strands of hair, as one small picture of slopes made in code and shared by everybody. */
import * as THREE from 'three';
import { rng } from '../../../../core/math/random/rng';
import type { Uv } from '../mesh/sheet';

const SIZE = 512;
/** Where each part has its place in the picture (pixels), and how large that is on a body (m). Round the trunk it goes from the back over the right side to the front. */
const PLACES = {
  trunk: { x: 0, y: 8, w: 384, h: 246, wide: 1.1, long: 0.64 },
  hair: { x: 388, y: 8, w: 120, h: 246, wide: 0.3, long: 0.17 },
  sleeve: { x: 0, y: 258, w: 254, h: 254, wide: 0.36, long: 0.55 },
  leg: { x: 258, y: 258, w: 254, h: 254, wide: 0.5, long: 0.95 },
} as const;
export type Part = keyof typeof PLACES;

/** From a place round and along a part, each from 0 to 1, to the picture. */
export function inPart(part: Part, [u, v]: Uv): Uv {
  const { x, y, w, h } = PLACES[part];
  return [(x + 1 + u * (w - 2)) / SIZE, (y + 1 + v * (h - 2)) / SIZE];
}

/** A fold from one place to another: how far it bows out, how high it is and how wide (m). */
type Fold = readonly [u0: number, v0: number, u1: number, v1: number, bow: number, high: number, wide: number];

/** Folds come where cloth is pulled or pushed together: from the armpits, over the belt, in the crook of the arm, at the cuff. */
const FOLDS: Record<'trunk' | 'sleeve' | 'leg', readonly Fold[]> = {
  trunk: [
    [0.21, 0.68, 0.3, 0.42, 0.02, 0.0045, 0.013], [0.2, 0.62, 0.27, 0.3, 0.02, 0.004, 0.014], [0.23, 0.74, 0.34, 0.6, -0.015, 0.003, 0.012], [0.54, 0.67, 0.45, 0.45, -0.02, 0.0045, 0.013], [0.55, 0.6, 0.49, 0.32, -0.015, 0.004, 0.015], [0.52, 0.75, 0.41, 0.63, 0.015, 0.003, 0.012],
    [0.1, 0.2, 0.27, 0.13, -0.02, 0.005, 0.013], [0.14, 0.29, 0.25, 0.23, 0.02, 0.004, 0.012], [0.48, 0.13, 0.64, 0.21, -0.02, 0.005, 0.013], [0.5, 0.25, 0.62, 0.3, 0.02, 0.004, 0.012], [0.3, 0.1, 0.42, 0.15, 0.015, 0.0035, 0.013], [0.36, 0.22, 0.48, 0.19, -0.015, 0.003, 0.013],
    [0.68, 0.24, 0.83, 0.15, 0.02, 0.0045, 0.014], [0.92, 0.17, 1.07, 0.23, 0.02, 0.0045, 0.014], [0.72, 0.7, 0.86, 0.38, 0.03, 0.0045, 0.017], [0.03, 0.72, -0.1, 0.42, -0.03, 0.0045, 0.017], [0.9, 0.36, 1.08, 0.31, -0.02, 0.0035, 0.015], [0.7, 0.36, 0.8, 0.31, 0.01, 0.0035, 0.013],
  ],
  sleeve: [
    [0.17, 0.5, 0.52, 0.455, 0.03, 0.0045, 0.01], [0.2, 0.535, 0.55, 0.545, -0.02, 0.005, 0.01], [0.16, 0.59, 0.5, 0.64, -0.03, 0.0045, 0.01], [0.22, 0.42, 0.42, 0.36, 0.02, 0.0035, 0.01], [0.24, 0.68, 0.46, 0.73, -0.02, 0.0035, 0.01],
    [0.05, 0.9, 0.52, 0.86, 0.02, 0.0045, 0.008], [0.4, 0.93, 0.9, 0.9, -0.015, 0.0045, 0.008], [0.62, 0.83, 1.12, 0.86, 0.02, 0.004, 0.009], [0.1, 0.12, 0.42, 0.28, 0.02, 0.0035, 0.012], [0.05, 0.16, -0.25, 0.32, 0.02, 0.0035, 0.012], [0.65, 0.5, 0.85, 0.62, 0.02, 0.0025, 0.013], [0.58, 0.32, 0.8, 0.22, 0.03, 0.0025, 0.015],
  ],
  leg: [
    [-0.1, 0.055, 0.3, 0.035, 0.012, 0.007, 0.011], [0.12, 0.085, 0.52, 0.07, -0.012, 0.0065, 0.011], [-0.2, 0.115, 0.22, 0.13, 0.012, 0.006, 0.012], [0.4, 0.045, 0.82, 0.03, 0.01, 0.0055, 0.011], [0.55, 0.09, 0.95, 0.105, -0.012, 0.005, 0.012], [0.1, 0.165, 0.4, 0.15, 0.012, 0.0045, 0.013], [0.62, 0.15, 0.9, 0.17, 0.01, 0.004, 0.013],
    [0.42, 0.475, 0.76, 0.462, 0.012, 0.006, 0.011], [0.4, 0.44, 0.72, 0.418, 0.015, 0.0055, 0.011], [0.43, 0.505, 0.78, 0.515, -0.014, 0.0055, 0.011], [0.46, 0.545, 0.7, 0.565, 0.01, 0.004, 0.012], [-0.08, 0.41, 0.24, 0.43, 0.02, 0.0035, 0.013], [0.25, 0.4, 0.38, 0.33, 0.01, 0.0035, 0.014], [0.78, 0.4, 0.95, 0.3, 0.015, 0.0035, 0.015],
    [0.9, 0.84, 0.3, 0.93, 0.02, 0.005, 0.014], [0.92, 0.8, 0.28, 0.82, 0.02, 0.0045, 0.014], [0.78, 0.83, 0.5, 0.78, 0.02, 0.005, 0.014], [0.8, 0.79, 0.55, 0.71, 0.015, 0.004, 0.014], [0.05, 0.74, 0.2, 0.6, 0.02, 0.003, 0.018], [0.4, 0.68, 0.5, 0.58, 0.01, 0.003, 0.016],
  ],
};

const STEPS = 10;
/** One fold laid over the heights of the picture, steeper on one side and running out at both ends. */
function crease(high: Float32Array, part: Part, [u0, v0, u1, v1, bow, tall, wide]: Fold): void {
  const { x, y, w, h, wide: across, long } = PLACES[part], px = across / w, py = long / h;
  const ax = u0 * across, ay = v0 * long, bx = u1 * across, by = v1 * long, far = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / far, ny = (bx - ax) / far;
  const line = Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS, b = 4 * t * (1 - t) * bow;
    return [ax + (bx - ax) * t + nx * b, ay + (by - ay) * t + ny * b] as const;
  });
  const room = 2.4 * wide, x0 = Math.floor((Math.min(...line.map((p) => p[0])) - room) / px), x1 = Math.ceil((Math.max(...line.map((p) => p[0])) + room) / px);
  const y0 = Math.max(Math.floor((Math.min(...line.map((p) => p[1])) - room) / py), 0), y1 = Math.min(Math.ceil((Math.max(...line.map((p) => p[1])) + room) / py), h - 1);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const p = i * px, q = j * py;
    let best = Infinity, along = 0, side = 0;
    for (let k = 0; k < STEPS; k++) {
      const [cx, cy] = line[k], dx = line[k + 1][0] - cx, dy = line[k + 1][1] - cy, t = Math.min(Math.max(((p - cx) * dx + (q - cy) * dy) / (dx * dx + dy * dy), 0), 1);
      const ex = p - cx - t * dx, ey = q - cy - t * dy, d = ex * ex + ey * ey;
      if (d < best) [best, along, side] = [d, (k + t) / STEPS, dx * ey - dy * ex];
    }
    const d = Math.sqrt(best) / (side > 0 ? wide : wide * 0.6);
    if (d < 2.4) high[(y + j) * SIZE + x + (((i % w) + w) % w)] += tall * Math.exp(-d * d) * Math.sin(Math.PI * Math.min(Math.max(along, 0), 1)) ** 0.8;
  }
}

/** Slow waves that repeat round a part, so that nothing between the folds is quite smooth. */
function waves(high: Float32Array, part: Part, next: () => number, tall: number, size: number): void {
  const { x, y, w, h, wide, long } = PLACES[part], n = Math.max(Math.round(wide / size), 2), m = Math.ceil(long / size) + 2, grid = Float32Array.from({ length: n * m }, () => next() - 0.5);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = (i / w) * n, b = (j / h) * (long / size), k = Math.floor(a), l = Math.floor(b), f = smooth(a - k), g = smooth(b - l), at = (c: number, r: number) => grid[r * n + (c % n)];
    high[(y + j) * SIZE + x + i] += tall * ((at(k, l) * (1 - f) + at(k + 1, l) * f) * (1 - g) + (at(k, l + 1) * (1 - f) + at(k + 1, l + 1) * f) * g);
  }
}

/** Strands run from the crown to the hairline. */
function strands(high: Float32Array): void {
  const { x, y, w, h } = PLACES.hair;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = j / h, sway = 0.6 * Math.sin(5 * v + 9 * u) + 0.35 * Math.sin(11 * v + 23 * u);
    high[(y + j) * SIZE + x + i] += 0.00055 * Math.sin(2 * Math.PI * (22 * u + sway)) + 0.0004 * Math.sin(2 * Math.PI * (37 * u - 1.3 * sway)) + 0.0009 * Math.sin(2 * Math.PI * (7 * u + 0.8 * sway));
  }
}

let made: THREE.DataTexture | null = null;
export function folds(): THREE.DataTexture {
  if (made) return made;
  const high = new Float32Array(SIZE * SIZE), next = rng(7), data = new Uint8Array(SIZE * SIZE * 4).fill(255);
  for (const part of ['trunk', 'sleeve', 'leg'] as const) {
    waves(high, part, next, 0.005, 0.075);
    waves(high, part, next, 0.0016, 0.032);
    for (const f of FOLDS[part]) crease(high, part, f);
  }
  strands(high);
  for (let i = 0; i < SIZE * SIZE; i++) data.set([128, 128, 255], i * 4);
  for (const { x, y, w, h, wide, long } of Object.values(PLACES)) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const at = (a: number, b: number) => high[(y + Math.min(Math.max(b, 0), h - 1)) * SIZE + x + ((a + w) % w)];
      const a = -((at(i + 1, j) - at(i - 1, j)) * w) / (2 * wide), b = -((at(i, j + 1) - at(i, j - 1)) * h) / (2 * long), n = Math.hypot(a, b, 1);
      data.set([127.5 + (127.5 * a) / n, 127.5 + (127.5 * b) / n, 127.5 + 127.5 / n], ((y + j) * SIZE + x + i) * 4);
    }
  }
  made = new THREE.DataTexture(data, SIZE, SIZE);
  made.magFilter = THREE.LinearFilter;
  made.minFilter = THREE.LinearMipmapLinearFilter;
  made.generateMipmaps = made.needsUpdate = true;
  made.anisotropy = 4;
  return made;
}
