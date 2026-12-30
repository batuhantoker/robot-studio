/** What is still left of a block over the finished part while the mill cuts it: a skin that sinks where a tool has been. */
import { GOODS } from '../../../../core/site/loose/ready';
import type { Program } from '../../../../core/site/machines/cnc/program';
import { PART, TOOLS } from '../../../../core/site/machines/mill/milling';
import { CUT, RAW } from '../../goods/metal';
import { type Skin, skin } from '../cnc/fused';

const [L, W, H] = GOODS.blank.size;
/** One step of the skin (m); how far it lies over the finished faces, and how far it goes under a finished floor. */
const STEP = 0.001, OVER = 0.00001, UNDER = 0.0005;
/** On what stays standing the skin sinks that far beyond the tool, so that its slope hides inside the wall. */
const BEYOND = 0.0016;

const { outline, pocket, bore, hole, ledge, top } = PART;

/** How far outside a rectangle with round corners a point is; below 0 inside. */
const beside = (x: number, y: number, { l, w, r }: { l: number; w: number; r: number }): number => {
  const dx = Math.abs(x) - w + r, dy = Math.abs(y) - l + r;
  return Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)) - r;
};

/** How high the finished part is at a point, `x` across the block and `y` along it from its middle. */
export function finished(x: number, y: number): number {
  if (beside(x, y, outline) > 0) return ledge;
  if (Math.hypot(Math.abs(x) - hole.w, Math.abs(y) - hole.l) < hole.r || Math.hypot(x, y) < bore) return ledge;
  return beside(x, y, pocket) < 0 ? pocket.floor : top;
}

export interface Stock {
  mesh: Skin['mesh'];
  /** Cut it as far as the program has come. */
  cut(line: number): void;
  /** How high it stands at a point now. */
  height(x: number, y: number): number;
}

const NX = Math.round(W / STEP), NY = Math.round(L / STEP), OVERALL = (NX + 1) * (NY + 1);

/** The corners of its top, and round it four walls with corners of their own, two for each: at the ledge and at the top. */
function shape() {
  const xs: number[] = [], ys: number[] = [], index: number[] = [], normals: number[] = [], rim: number[] = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    xs.push(i * STEP - W / 2);
    ys.push(j * STEP - L / 2);
    normals.push(0, 0, 1);
    const a = j * (NX + 1) + i, c = a + NX + 1;
    if (i < NX && j < NY) index.push(a, a + 1, c + 1, a, c + 1, c);
  }
  const sides = [[0, 1, NX, 0, -1], [NX, NX + 1, NY, 1, 0], [OVERALL - 1, -1, NX, 0, 1], [NY * (NX + 1), -NX - 1, NY, -1, 0]];
  for (const [first, step, count, x, y] of sides) for (let k = 0; k <= count; k++) {
    const at = OVERALL + 2 * rim.length;
    rim.push(first + k * step);
    normals.push(x, y, 0, x, y, 0);
    if (k < count) index.push(at, at + 2, at + 3, at, at + 3, at + 1);
  }
  return { xs, ys, index, normals, rim };
}

/** The part's underside is the origin, x across the block and y along it. */
export function stock({ from, lines }: Program): Stock {
  const { xs, ys, index, normals, rim } = shape(), corners = OVERALL + 2 * rim.length;
  const { mesh, place, paint, changed } = skin(corners, index, normals), goal = xs.map((x, i) => finished(x, ys[i])), heights = new Float32Array(OVERALL);
  let come = Infinity;

  const whole = () => {
    heights.fill(H);
    for (let i = 0; i < corners; i++) paint(i, RAW());
    xs.forEach((x, i) => place.setXYZ(i, x, ys[i], H));
    rim.forEach((v, k) => {
      const x = xs[v] + Math.sign(xs[v]) * OVER, y = ys[v] + Math.sign(ys[v]) * OVER;
      place.setXYZ(OVERALL + 2 * k, x, y, ledge - UNDER);
      place.setXYZ(OVERALL + 2 * k + 1, x, y, H);
    });
    come = 0;
  };

  /** One straight cut, its tip going from `a` to `b`. */
  const pass = (a: readonly number[], b: readonly number[], r: number, faces: boolean) => {
    const reach = r + BEYOND, [dx, dy, dz] = [0, 1, 2].map((k) => b[k] - a[k]), long = dx * dx + dy * dy;
    const first = (k: 0 | 1, half: number) => Math.max(0, Math.ceil((Math.min(a[k], b[k]) - reach + half) / STEP));
    const last = (k: 0 | 1, half: number, n: number) => Math.min(n, Math.floor((Math.max(a[k], b[k]) + reach + half) / STEP));
    for (let j = first(1, L / 2); j <= last(1, L / 2, NY); j++) for (let i = first(0, W / 2); i <= last(0, W / 2, NX); i++) {
      const v = j * (NX + 1) + i, t = long < 1e-12 ? Number(dz < 0) : Math.min(1, Math.max(0, ((xs[v] - a[0]) * dx + (ys[v] - a[1]) * dy) / long));
      const off = Math.hypot(xs[v] - a[0] - t * dx, ys[v] - a[1] - t * dy), z = a[2] + t * dz, stays = !faces && goal[v] === top;
      if (off > (stays ? reach : r)) continue;
      const to = faces ? z + OVER : stays || z <= goal[v] + UNDER ? Math.min(z, goal[v]) - UNDER : z;
      if (to >= heights[v]) continue;
      heights[v] = to;
      place.setZ(v, to);
      paint(v, CUT());
    }
  };

  return {
    mesh,
    height: (x, y) => heights[Math.round((y + L / 2) / STEP) * (NX + 1) + Math.round((x + W / 2) / STEP)],
    cut(line) {
      if (line === come) return;
      if (line < come) whole();
      for (let i = Math.floor(come); i < Math.min(line, lines.length); i++) {
        const { how, tool, to } = lines[i], was = i ? lines[i - 1].to : from, { r, long } = TOOLS[tool];
        const tip = (t: number) => [0, 1, 2].map((k) => was[k] + (to[k] - was[k]) * t - (k === 2 ? long : 0));
        if (how === 'cut') pass(tip(Math.max(0, come - i)), tip(Math.min(1, line - i)), r, tool === 0);
      }
      rim.forEach((v, k) => place.setZ(OVERALL + 2 * k + 1, Math.max(ledge - UNDER, heights[v])));
      come = line;
      changed();
    },
  };
}
