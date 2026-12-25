/** Spreads points evenly over a surface they stay on. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Field, onto } from './field';
import type { Sheet } from './sheet';

/** Moves `points` toward the middle of their neighbours in the nets of rows they belong to, `times` over; those on the middle line stay on it. They gather where `pulls` is more. */
export function even<P extends string>(sheet: Sheet<P>, points: Iterable<number>, nets: readonly (readonly (readonly number[])[])[], f: Field, times: number, pulls: (p: Vec3) => number = () => 1): void {
  const near = new Map<number, Set<number>>();
  for (const i of points) near.set(i, new Set());
  const tie = (a: number, b: number) => {
    if (a < 0 || b < 0 || a === b) return;
    near.get(a)?.add(b);
    near.get(b)?.add(a);
  };
  for (const net of nets) net.forEach((row, r) => row.forEach((id, c) => {
    if (c) tie(row[c - 1], id);
    if (r) tie(net[r - 1][c], id);
  }));
  for (let n = 0; n < times; n++) {
    for (const [i, beside] of near) {
      const middle = Math.abs(sheet.at[i][1]) < 1e-7, q: Vec3 = [0, 0, 0];
      const those = middle ? [...beside].filter((k) => Math.abs(sheet.at[k][1]) < 1e-7) : [...beside];
      if (!those.length) continue;
      const pull = those.map((k) => pulls(sheet.at[k])), all = pull.reduce((a, b) => a + b);
      those.forEach((k, n) => q.forEach((_, a) => (q[a] += (sheet.at[k][a] * pull[n]) / all)));
      const p = onto(f, q);
      sheet.at[i] = middle ? [p[0], 0, p[2]] : p;
    }
  }
}
