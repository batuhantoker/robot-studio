/** The left ear, in the frame of the head. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Field, reach } from '../mesh/field';
import type { Follow, Sheet } from '../mesh/sheet';

/** Round the ear from the front of its top: behind the start of the ear, over its middle, and how far it stands out (m). */
const RIM: readonly (readonly [number, number, number])[] = [
  [0.002, 0.01, 0.004], [0.005, 0.0235, 0.008], [0.0125, 0.0315, 0.0125], [0.022, 0.0315, 0.0165], [0.0295, 0.0235, 0.0195], [0.032, 0.011, 0.0195], [0.0295, -0.0025, 0.0165], [0.0225, -0.0135, 0.0125], [0.015, -0.0225, 0.0095], [0.0075, -0.0265, 0.007], [0.001, -0.021, 0.0045], [-0.0015, -0.008, 0.005], [0.0005, 0.001, 0.0045],
];
/** From the rim to the hole: how far in, and how much it stands out against the rim (m). */
const BOWL: readonly (readonly [number, number])[] = [[0.1, 0.0022], [0.3, -0.001], [0.6, -0.003]];

export function ear<P extends string>(sheet: Sheet<P>, f: Field, place: (p: Vec3) => Vec3, follow: Follow, paint: P): void {
  const side = reach(f, [-0.008, 0, 0.002], [0, 1, 0], 0.075), lean = 0.17, hole: readonly [number, number] = [0.009, 0.001];
  const at = (back: number, up: number, out: number, shade = 1) => {
    const x = 0.006 - (back * Math.cos(lean) + up * Math.sin(lean)), z = 0.002 + up * Math.cos(lean) - back * Math.sin(lean);
    return sheet.point(place([x, side - 0.002 + out, z]), follow, shade);
  };
  const rim = RIM.map(([b, u, o]) => at(b, u, o)), behind = RIM.map(([b, u]) => at(b * 0.72 + 0.002, u * 0.8, -0.007, 0.8));
  const rows = BOWL.map(([into, out]) => RIM.map(([b, u, o]) => at(b + (hole[0] - b) * into, u + (hole[1] - u) * into, Math.max(o + (0.009 - o) * into + out, 0.001), 1 - 0.45 * into)));
  const middle = at(hole[0], hole[1], -0.001, 0.45), all = [behind, rim, ...rows].map((r) => [...r, r[0]]);
  sheet.weave(all.map((r) => [...r].reverse()), () => paint);
  const last = rows[rows.length - 1];
  last.forEach((id, i) => sheet.face(paint, [last[(i + 1) % last.length], id, middle], [[0, 0], [0, 0], [0, 0]]));
}
