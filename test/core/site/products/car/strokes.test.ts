import { expect, it } from 'vitest';
import { type Vec3, norm, sub } from '@/core/math/linear/vec';
import { above, behind, flank } from '@/core/site/products/car/body/path';
import { outside } from '@/core/site/products/car/body/surface';
import { leftStrokes } from '@/core/site/products/car/strokes';

it('stays on the outside and on the left half, in steps a gun can go straight', () => {
  for (const [half, strokes] of Object.entries(leftStrokes())) for (const stroke of strokes) {
    expect(stroke.every(({ p }) => Math.abs(outside(p)) < 1e-3 && p[1] > 0.05 && (half === 'front' ? p[0] > -1e-6 : p[0] < 1e-6))).toBe(true);
    expect(Math.max(...stroke.slice(1).map((s, i) => norm(sub(s.p, stroke[i].p))))).toBeLessThan(0.33);
  }
});

it('begins each stroke near the end of the last one', () => {
  for (const strokes of Object.values(leftStrokes())) {
    const far = strokes.slice(1).map((s, i) => norm(sub(s[0].p, strokes[i].at(-1)!.p)));
    expect(far.filter((v) => v > 0.45).length).toBeLessThanOrEqual(3);
  }
});

it('leaves nothing out that is painted', () => {
  const dots = Object.values(leftStrokes()).flat(2).map((d) => d.p), missed: Vec3[] = [];
  const places = [0.1, 0.4, 0.6, 0.75].flatMap((z) => [-0.8, -0.5, -0.2, 0.1, 0.4, 0.7].map((x) => flank(x, z)));
  places.push(...[-1.4, -1, -0.5, 0, 0.15, 1.05, 1.3, 1.6].flatMap((x) => [0.02, 0.2, 0.4, 0.5].map((y) => above(x, y))), ...[0.55, 0.7, 0.8].flatMap((z) => [0.02, 0.3, 0.6].map((y) => behind(y, z))));
  for (const p of places) if (Math.min(...dots.map((d) => norm(sub(d, p)))) > 0.2) missed.push(p);
  expect(missed).toEqual([]);
});
