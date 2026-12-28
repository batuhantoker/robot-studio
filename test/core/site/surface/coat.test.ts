/** What the spots of a part get from a tool that goes over it. */
import { expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { add, scale } from '@/core/math/linear/vec';
import { coatOf, coated } from '@/core/site/surface/coat';
import { finishOf } from '@/core/site/surface/finishes';
import { countOf, patchOf } from '@/core/site/surface/patch';
import { STEP, rowsOf } from '@/core/site/surface/rows';
import { SHAPES, type ShapeId } from '@/core/site/surface/shapes';
import { coversBy } from '@/core/site/surface/tools';

const TO = { R: rodrigues([1, 0, 0], 0.5), p: [0.2, 0.1, 0.8] as [number, number, number] };
const KINDS = ['sander', 'spray_gun', 'scanner'] as const, all = (Object.keys(SHAPES) as ShapeId[]).flatMap((id) => KINDS.map((kind) => [id, kind] as const));

it.each(all)('is enough nearly everywhere on a %s, where the %s gets to all of it', (id, kind) => {
  const patch = patchOf(id, 1.2, 0.8, TO), finish = finishOf(coversBy(kind)!), got = coatOf(patch, finish, rowsOf(patch, finish), () => true);
  expect(got.filter((v) => v >= finish.enough).length / got.length).toBeGreaterThan(0.97);
});

it.each(all)('is all that it can be there, looked at only near the tool: %s, %s', (id, kind) => {
  const patch = patchOf(id, 1, 0.6, TO), finish = finishOf(coversBy(kind)!), rows = rowsOf(patch, finish), n = rows.us.length, some = [0, 5, Math.floor(n / 2), n + 3, n * rows.vs.length - 1];
  const near = coatOf(patch, finish, rows, (at) => some.includes(at)), full = Array.from({ length: countOf(patch) }, () => 0), dt = near.reduce((a, b) => a + b, 0);
  for (const at of some) {
    const { p, n: out } = patch.at(rows.us[at % n], rows.vs[Math.floor(at / n)]);
    coated(patch, full, { finish, p: add(p, scale(out, finish.off)), way: scale(out, -1) }, STEP / finish.pace);
  }
  const by = dt / full.reduce((a, b) => a + b, 0);
  expect(by).toBeGreaterThan(0.9);
  expect(by).toBeLessThan(1.1);
  near.forEach((v, i) => expect(v).toBeCloseTo(by * full[i], 9));
});
