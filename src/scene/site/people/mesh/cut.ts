/** Cuts faces along a line across them, so that its two sides can have their own paint. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { Follow, Sheet, Uv } from './sheet';

/** Closer to the line than this (m) a point counts as on it. */
const ON = 6e-4;

const both = (a: Follow, b: Follow, t: number): Follow => {
  const sum = new Map(a.map(([bone, share]) => [bone, share * (1 - t)]));
  for (const [bone, share] of b) sum.set(bone, (sum.get(bone) ?? 0) + share * t);
  return [...sum];
};

/** Cuts all faces from number `from` on where `past`, how far a place is past the line (m), is 0. */
export function cut<P extends string>(sheet: Sheet<P>, from: number, past: (p: Vec3) => number): void {
  const made = new Map<string, number>();
  const middle = (i: number, k: number, t: number): number => {
    const [a, b, u] = i < k ? [i, k, t] : [k, i, 1 - t], key = `${a} ${b}`, p = sheet.at[a], q = sheet.at[b];
    if (!made.has(key)) made.set(key, sheet.point([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u], both(sheet.follow[a], sheet.follow[b], u)));
    return made.get(key)!;
  };
  for (const { paint, points, uv } of sheet.faces.splice(from)) {
    const far = points.map((i) => {
      const d = past(sheet.at[i]);
      return Math.abs(d) < ON ? 0 : d;
    });
    for (const side of [1, -1]) {
      if (!far.some((d) => d * side > 0)) continue;
      const p: number[] = [], u: Uv[] = [];
      points.forEach((id, i) => {
        const n = (i + 1) % points.length, a = far[i] * side, b = far[n] * side, t = a / (a - b);
        if (a >= 0) p.push(id), u.push(uv[i]);
        if (a * b < 0) p.push(middle(id, points[n], t)), u.push([uv[i][0] + (uv[n][0] - uv[i][0]) * t, uv[i][1] + (uv[n][1] - uv[i][1]) * t]);
      });
      sheet.face(paint, p, u);
    }
  }
}
