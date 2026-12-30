import { expect, it } from 'vitest';
import { dot, norm, sub } from '@/core/math/linear/vec';
import { outside } from '@/core/site/products/car/body/surface';
import { PANE } from '@/core/site/products/car/joints/flanges';
import { glueLines } from '@/core/site/products/car/joints/glue';

it.each(Object.entries(glueLines()))('leads once round the %s in even steps, on the inner face of the glass', (_, dabs) => {
  const next = (i: number) => dabs[(i + 1) % dabs.length], steps = dabs.map(({ p }, i) => norm(sub(next(i).p, p))), mean = steps.reduce((a, b) => a + b) / steps.length;
  expect([Math.min(...steps) > 0.8 * mean, Math.max(...steps) < 1.2 * mean, mean < 0.05]).toEqual([true, true, true]);
  dabs.forEach(({ p, n, way }, i) => {
    expect(Math.abs(outside(p) + PANE.deep + PANE.thick)).toBeLessThan(0.0015);
    expect([norm(n), norm(way), dot(n, way)]).toEqual([expect.closeTo(1, 6), expect.closeTo(1, 6), expect.closeTo(0, 1)]);
    // Onwards, never back, and in no sharper a turn than a nozzle follows.
    expect(dot(way, next(i).way)).toBeGreaterThan(0.6);
  });
  // It begins in the middle of the lower edge.
  expect(dabs[0].p[1]).toBeCloseTo(0, 4);
  expect(dabs[0].p[2] - Math.min(...dabs.map((d) => d.p[2]))).toBeLessThan(0.02);
});

it('goes round the left half as it does round the right one', () => {
  for (const dabs of Object.values(glueLines())) for (let i = 1; i < dabs.length / 2; i++) {
    const [x, y, z] = dabs[i].p, [u, v, w] = dabs[dabs.length - i].p;
    expect([u, v, w]).toEqual([expect.closeTo(x, 3), expect.closeTo(-y, 3), expect.closeTo(z, 3)]);
  }
});
