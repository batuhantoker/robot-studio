/** The mirror on the front door: a housing like a flat egg, cut off behind where the glass is, on a short arm. */
import { type Vec3, add } from '../../../../../core/math/linear/vec';
import { flank } from '../../../../../core/site/products/car/body/path';
import type { Sheet } from '../sheet/sheet';

const AT: Vec3 = [0.6, 0.925, 0.872];
/** From the glass forward: how far, and how large it is there across and up, as shares of the whole. */
const RINGS = [[-0.03, 0.9, 0.86], [-0.024, 0.97, 0.95], [0, 1, 1], [0.03, 0.96, 0.95], [0.055, 0.82, 0.8], [0.072, 0.58, 0.56], [0.08, 0.3, 0.3], [0.082, 0, 0]] as const;
/** So much lighter than the housing is the glass. */
const SIZE = { across: 0.105, up: 0.062 }, SIDES = 16, PANE = 14;

/** Round, but with fuller corners than an ellipse has. */
const round = (a: number): [number, number] => [Math.cos(a), Math.sin(a)].map((v) => Math.sign(v) * Math.abs(v) ** 0.72) as [number, number];

export function mirror(s: Sheet): void {
  const at = (k: number, a: number): Vec3 => { const [x, w, h] = RINGS[k], [c, d] = round(a); return add(AT, [x - 0.12 * w * SIZE.across * c, w * SIZE.across * c, h * SIZE.up * d]); };
  const rows = RINGS.map(([x], k) => Array.from({ length: SIDES + 1 }, (_, j) => {
    const a = (2 * Math.PI * j) / SIDES, before = RINGS[Math.max(0, k - 1)], after = RINGS[Math.min(RINGS.length - 1, k + 1)];
    const lean = (before[1] - after[1]) / Math.max(1e-3, after[0] - before[0]) / 12;
    const n: Vec3 = x > 0.08 ? [1, 0, 0] : [lean, Math.cos(a) / 1.7, Math.sin(a)], l = Math.hypot(...n);
    return s.corner(at(k, a), [n[0] / l, n[1] / l, n[2] / l]);
  }));
  for (let k = 1; k < rows.length; k++) s.strip(rows[k - 1], rows[k]);
  const middle = s.corner(add(AT, [-0.03, 0, 0]), [-1, 0, 0], PANE), rim = Array.from({ length: SIDES + 1 }, (_, j) => s.corner(at(0, (2 * Math.PI * j) / SIDES), [-1, 0, 0], PANE));
  for (let j = 1; j <= SIDES; j++) s.tri(middle, rim[j - 1], rim[j]);
  const section = [[0.035, 0.012], [-0.03, 0.012], [-0.03, -0.012], [0.035, -0.012], [0.035, 0.012]];
  const arm = (at: (x: number, z: number) => Vec3) => section.map(([a, c]) => s.corner(at(a, c), [Math.sign(a) * 0.5, 0, Math.sign(c)]));
  s.strip(arm((a, c) => [0.624 + a, 0.86, 0.852 + c]), arm((a, c) => flank(0.63 + a, 0.812 + c)));
}
