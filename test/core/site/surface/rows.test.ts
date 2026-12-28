/** The rows in which a tool goes over a part. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { finishOf } from '@/core/site/surface/finishes';
import { countOf, patchOf } from '@/core/site/surface/patch';
import { STEP, beside, lacking, placeAt, rowsOf } from '@/core/site/surface/rows';

const patch = patchOf('panel', 1.2, 0.8, { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0] }), sand = finishOf({ does: 'sand', wide: 0.07 }), paint = finishOf({ does: 'paint', wide: 0.06 });

describe('rows', () => {
  it('are no further apart than the tool needs, from edge to edge, with places close to each other', () => {
    for (const finish of [sand, paint]) {
      const { us, vs } = rowsOf(patch, finish), gaps = (all: readonly number[], long: number) => all.slice(1).map((v, i) => (v - all[i]) * long);
      expect(Math.max(...gaps(vs, patch.wide))).toBeLessThanOrEqual(finish.apart + 1e-9);
      expect(Math.max(...gaps(us, patch.long))).toBeLessThanOrEqual(STEP + 1e-9);
      expect([vs[0] * patch.wide, (1 - vs.at(-1)!) * patch.wide]).toEqual([expect.closeTo(finish.inside, 9), expect.closeTo(finish.inside, 9)]);
      expect(us[0] * patch.long).toBeCloseTo(finish.ends, 9);
    }
  });

  it('go past the ends for a tool that has to be up to speed there, and not for one that lies on the part', () => {
    const [a, b] = [rowsOf(patch, sand), rowsOf(patch, paint)];
    expect([a.us[0] > 0, a.lead]).toEqual([true, 1]);
    expect(b.us[0]).toBeLessThan(0);
    expect(b.lead * STEP).toBeGreaterThan(paint.wide);
  });

  it('are one through the middle where the part is narrower than the tool', () => {
    const { vs } = rowsOf(patchOf('panel', 1, 0.3, { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0] }), { ...sand, inside: 0.2 });
    expect(vs).toEqual([0.5]);
  });

  it('have every dot at the place that is nearest to it', () => {
    const rows = rowsOf(patch, sand), { us, vs, of } = rows;
    expect(of).toHaveLength(countOf(patch));
    for (const [i, j] of [[0, 0], [17, 5], [patch.along - 1, patch.across - 1]]) {
      const u = (i + 0.5) / patch.along, v = (j + 0.5) / patch.across, at = of[i + j * patch.along], far = (k: number) => Math.hypot((us[k % us.length] - u) * patch.long, (vs[Math.floor(k / us.length)] - v) * patch.wide);
      expect(at).toBe(placeAt(rows, u, v));
      expect(far(at)).toBeCloseTo(Math.min(...Array.from({ length: us.length * vs.length }, (_, k) => far(k))), 9);
    }
  });
});

it('knows which places are next to each other', () => {
  const rows = { us: [0, 0.5, 1], vs: [0, 1] };
  expect([0, 1, 5].map((at) => beside(rows, at).sort())).toEqual([[1, 3], [0, 2, 4], [2, 4]]);
});

it('knows the places that still lack something', () => {
  const rows = rowsOf(patch, sand), got = Array.from({ length: countOf(patch) }, () => 1), { of, us } = rows;
  expect(lacking(rows, undefined, 0.5).reduce((a, b) => a + b, 0)).toBe(new Set(of).size);
  expect(new Set([...of].map((at) => Math.floor(at / us.length))).size).toBe(rows.vs.length);
  expect(lacking(rows, got, 0.5).some(Boolean)).toBe(false);
  got[1234] = 0.4;
  expect([...lacking(rows, got, 0.5)].flatMap((l, i) => (l ? [i] : []))).toEqual([rows.of[1234]]);
});
