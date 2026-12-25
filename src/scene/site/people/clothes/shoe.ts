/** The left safety shoe: a thick sole with a heel, and an upper with a cap and laces that goes in under the trousers. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { BONE } from '../bones';
import { across, ease } from '../body/follow';
import { type Body, jointsOf, sizeOf, typical } from '../body/measures';
import { type Field, join, loft, onto } from '../mesh/field';
import type { Follow, Sheet } from '../mesh/sheet';

/** Along the sole from the toe to the heel: ahead of the ankle, half-widths on the outer and the inner side, and how high the sole is off the floor. For a foot 0.271 long. */
const SOLE_LINE: readonly (readonly [number, number, number, number])[] = [
  [0.25, 0, 0, 0.013], [0.244, 0.0225, 0.0255, 0.0105], [0.227, 0.0385, 0.0395, 0.006], [0.198, 0.0495, 0.047, 0.002], [0.158, 0.054, 0.0485, 0], [0.114, 0.0505, 0.043, 0], [0.072, 0.0445, 0.0375, 0.0075], [0.034, 0.0405, 0.0365, 0.008],
  [-0.004, 0.0395, 0.0385, 0], [-0.038, 0.035, 0.035, 0], [-0.058, 0.0215, 0.0215, 0.001], [-0.065, 0, 0, 0.003],
];
/** The upper along the same line: height of its middle, up, down, outer and inner half-width. */
const UPPER = loft([
  [-0.066, 0, 0.044, 0.034, 0.02, 0.018, 0.018, 2.2], [-0.055, 0, 0.046, 0.05, 0.03, 0.03, 0.03, 2.3], [-0.03, 0, 0.046, 0.074, 0.03, 0.0375, 0.037, 2.3], [0, 0, 0.046, 0.088, 0.03, 0.0395, 0.038, 2.2], [0.035, 0, 0.044, 0.086, 0.03, 0.04, 0.0365, 2.15],
  [0.07, 0.001, 0.042, 0.071, 0.03, 0.044, 0.038, 2.1], [0.11, 0.002, 0.04, 0.053, 0.03, 0.0495, 0.0425, 2.15], [0.15, 0.002, 0.038, 0.042, 0.03, 0.0525, 0.047, 2.3], [0.187, 0.001, 0.037, 0.039, 0.03, 0.049, 0.0465, 2.5],
  [0.216, 0, 0.036, 0.0355, 0.03, 0.041, 0.0415, 2.5], [0.236, 0, 0.035, 0.028, 0.03, 0.0285, 0.031, 2.4], [0.247, 0, 0.034, 0.014, 0.02, 0.012, 0.014, 2.2],
].map(([at, side, z, up, down, out, inner, n]) => [at, z, side, up, down, out, inner, n] as const), { from: [0, 0, 0], ahead: [0, 0, 1], left: [0, 1, 0], along: [1, 0, 0] });
const SHAFT = loft([[0.05, -0.002, 0, 0.057, 0.052, 0.039, 0.038, 2], [0.1, -0.006, 0, 0.052, 0.045, 0.038, 0.038, 2], [0.16, -0.008, 0, 0.05, 0.047, 0.039, 0.039, 2]]);
const FIELD: Field = (x, y, z) => join(UPPER(x, y, z), SHAFT(x, y, z), 0.035);
/** Feet point out a little. */
const OUT = 0.1;
/** Where the laces cross the instep, ahead of the ankle (m). */
const LACES = [0.071, 0.087, 0.103, 0.119];

export function shoe<P extends string>(sheet: Sheet<P>, b: Body, paints: { upper: P; cap: P; sole: P; welt: P; lace: P }): void {
  const s = sizeOf(b), k = (typical(b).foot / 0.271) * s, { ankle, ball } = jointsOf(b), c = Math.cos(OUT), d = Math.sin(OUT);
  const place = ([x, y, z]: Vec3): Vec3 => [ankle[0] + (x * c - y * d) * k, ankle[1] + (x * d + y * c) * k, z * k];
  const bend = (ball[0] - ankle[0]) / k;
  const follow = ([x, , z]: Vec3): Follow => {
    const [, , toes] = across(x - bend, 0.001, 0.05), shin = ease((z - 0.1) / 0.05) * 0.7;
    return [[BONE.foot, (1 - toes) * (1 - shin)], [BONE.toes, toes], [BONE.shin, shin * (1 - toes)]];
  };
  const put = (p: Vec3, shade = 1) => sheet.point(place(p), follow(p), shade);

  // Round the sole: down the outer side from the toe to the heel, and back on the inner one.
  const n = SOLE_LINE.length, round = [...SOLE_LINE.keys(), ...Array.from({ length: n - 2 }, (_, i) => n - 2 - i)];
  const edge = round.map((i, q): Vec3 => [SOLE_LINE[i][0], q < n ? SOLE_LINE[i][1] : -SOLE_LINE[i][2], SOLE_LINE[i][3]]);
  const inset = ([x, y, z]: Vec3, by: number, up: number): Vec3 => [x - Math.sign(x - 0.09) * by * Math.abs((x - 0.09) / 0.155) ** 3, y * (1 - by / 0.05), z + up];
  const thick = (x: number) => 0.031 + 0.004 * ease((0.05 - x) / 0.06), level = (x: number, up: number) => (p: Vec3): Vec3 => [p[0], p[1], thick(x) + up];
  const ring = (ids: number[]) => [...ids, ids[0]];
  const bottom = edge.map((p) => put(inset(p, 0.0035, 0))), low = edge.map((p) => put(inset(p, 0, 0.005))), side = edge.map((p) => put(level(p[0], -0.0085)(p))), high = edge.map((p) => put(level(p[0], 0)(p)));
  // It goes in under the upper.
  const welt = edge.map((p) => put(inset(level(p[0], 0)(p), 0.0095, 0)));
  sheet.weave([bottom, low, side, high, welt].map(ring), (r) => (r > 1 ? paints.welt : paints.sole));
  for (let i = 0; i + 1 < n; i++) {
    const at = (q: number) => bottom[q % bottom.length], inner = (q: number) => at(q === 0 ? 0 : bottom.length - q);
    sheet.face(paints.sole, [at(i), inner(i), inner(i + 1), at(i + 1)], [[0, 0], [0, 0], [0, 0], [0, 0]]);
  }

  // The upper, from the sole's edge over the foot to the shaft.
  const shaft = round.map((_, q): Vec3 => {
    const a = (2 * Math.PI * q) / round.length;
    return [-0.008 + 0.05 * Math.cos(a), 0.039 * Math.sin(a), 0.155];
  });
  const rows = [0, 0.12, 0.28, 0.47, 0.67, 1].map((t) => edge.map((p, q) => {
    const e = inset(level(p[0], -0.002)(p), 0.0065, 0), g = shaft[q], up = ease(t) * 0.35 + t * 0.65;
    return put(t === 0 ? e : onto(FIELD, [e[0] + (g[0] - e[0]) * t, e[1] + (g[1] - e[1]) * t * t, e[2] + (g[2] - e[2]) * up]));
  }));
  const cap = (q: number) => edge[q][0] > 0.19 && edge[(q + 1) % edge.length][0] > 0.19;
  sheet.weave(rows.map(ring), (r, q) => (r < 2 && cap(q) ? paints.cap : paints.upper));

  for (const x of LACES) {
    const across = [-0.017, -0.006, 0.006, 0.017], line = (ahead: number, up: number) => across.map((y) => {
      const p = onto(FIELD, [x + ahead, y, 0.045 + (0.127 - x) * 0.62 + 0.04]);
      return put([p[0], p[1], p[2] + up]);
    });
    sheet.weave([line(0.0045, 0), line(0.0015, 0.0025), line(-0.0045, 0.0005)], () => paints.lace);
  }
}
