/** The edge of a cloth turned in, so that one sees neither how thin it is nor through it. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Field, away } from './field';
import type { Follow, Sheet } from './sheet';

/** `line` runs to the right, seen from outside with the cloth above it; the inside goes `deep` the way of `up` and `closer` to what wears it, and `follow`s that. */
export function turnedIn<P extends string>(sheet: Sheet<P>, line: readonly number[], f: Field, up: Vec3, paint: P, deep = 0.05, closer: number | ((p: Vec3) => number) = 0.006, follow?: (p: Vec3) => Follow, thick = 0.003): void {
  const row = (rise: number, into: typeof closer, shade: number) => {
    const made = new Map<number, number>();
    return line.map((id) => {
      const p = sheet.at[id], n = away(f, p), inward = typeof into === 'number' ? into : into(p);
      const q: Vec3 = [p[0] - n[0] * inward + up[0] * rise, p[1] && p[1] - n[1] * inward + up[1] * rise, p[2] - n[2] * inward + up[2] * rise];
      if (!made.has(id)) made.set(id, sheet.point(q, follow && rise > 0.002 ? follow(q) : sheet.follow[id], shade));
      return made.get(id)!;
    });
  };
  sheet.weave([row(deep, closer, 0.3), row(0.001, thick, 0.7), [...line]], () => paint);
}
