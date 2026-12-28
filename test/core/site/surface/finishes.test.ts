/** What a part gets from a tool that goes along its rows as it should, without an arm. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { add, scale } from '@/core/math/linear/vec';
import { coated } from '@/core/site/surface/coat';
import { type Covers, type Finish, ORDER, finishOf } from '@/core/site/surface/finishes';
import { type Patch, countOf, patchOf } from '@/core/site/surface/patch';
import { rowsOf } from '@/core/site/surface/rows';
import { SHAPES, type ShapeId } from '@/core/site/surface/shapes';

const FLAT = { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0] as [number, number, number] }, STEP = 1 / 60;
const SAND: Covers = { does: 'sand', wide: 0.068 }, PAINT: Covers = { does: 'paint', wide: 0.064 }, SCAN: Covers = { does: 'scan', wide: 0.155 };

/** What each dot has got in the end, the least first. */
function gone(patch: Patch, finish: Finish): number[] {
  const { us, vs } = rowsOf(patch, finish), got = Array.from({ length: countOf(patch) }, () => 0), [from, to] = [us[0], us.at(-1)!], steps = Math.ceil(((to - from) * patch.long) / finish.pace / STEP);
  for (const v of vs) for (let i = 0; i <= steps; i++) {
    const { p, n } = patch.at(from + (i / steps) * (to - from), v);
    coated(patch, got, { finish, p: add(p, scale(n, finish.off)), way: scale(n, -1) }, STEP);
  }
  return got.sort((a, b) => a - b);
}

const mean = (all: readonly number[]): number => all.reduce((a, b) => a + b) / all.length;

describe.each(Object.keys(SHAPES) as ShapeId[])('a %s', (id) => {
  const patch = patchOf(id, 1.2, 0.8, FLAT);

  it('is painted all over, with nothing left thin', () => {
    const got = gone(patch, finishOf(PAINT));
    expect(got[0]).toBeGreaterThan(0.95);
    expect(got.at(-1)! / mean(got)).toBeLessThan(1.3);
  });

  it('is sanded and scanned all over but for its very corners', () => {
    for (const covers of [SAND, SCAN]) {
      const finish = finishOf(covers), got = gone(patch, finish);
      expect(got[0]).toBeGreaterThan(0.2);
      expect(got.filter((g) => g < finish.wants).length / got.length).toBeLessThan(0.04);
    }
  });
});

it('gets one coat on the average from any tool, on a large flat part, however fast that goes', () => {
  const patch = patchOf('panel', 2.4, 1.4, FLAT);
  for (const covers of [SAND, PAINT, SCAN]) for (const speed of [1, 2.5]) expect(mean(gone(patch, finishOf(covers, speed)))).toBeCloseTo(1, 0.8);
});

it('is done all but wholly by a tool that goes where it should, however small it is', () => {
  for (const id of Object.keys(SHAPES) as ShapeId[]) for (const [long, wide] of [[0.4, 0.3], [1.2, 0.8]]) for (const covers of [SAND, PAINT, SCAN]) {
    const finish = finishOf(covers), got = gone(patchOf(id, long, wide, FLAT), finish);
    expect(got.filter((g) => g >= finish.enough).length / got.length).toBeGreaterThan(0.985);
  }
});

describe('a tool', () => {
  it('gives nothing from too far off, from the side or from behind', () => {
    for (const covers of [SAND, PAINT, SCAN]) {
      const { gives, off, wide } = finishOf(covers);
      expect(gives(off, 0, 1)).toBeGreaterThan(0);
      expect([gives(off + 0.3, 0, 1), gives(off, 1.05 * wide, 1), gives(off, 0, -1), gives(-0.02, 0, 1)]).toEqual([0, 0, 0, 0]);
    }
  });

  it('that sprays gives as much from further off, only thinner and wider', () => {
    const { gives, off, wide } = finishOf(PAINT), all = (far: number) => { let sum = 0; const d = wide / 200; for (let r = d / 2; r < 3 * wide; r += d) sum += 2 * Math.PI * r * d * gives(far, r, 1); return sum; };
    expect(all(1.5 * off) / all(off)).toBeCloseTo(1, 3);
    expect(gives(1.5 * off, 0, 1)).toBeLessThan(gives(off, 0, 1) / 2);
    expect(gives(1.5 * off, 1.2 * wide, 1)).toBeGreaterThan(0);
  });

  it('is the same one each time, and goes slower the more it does to a part', () => {
    expect(finishOf({ ...SAND })).toBe(finishOf(SAND));
    expect(finishOf(SAND, 2)).toMatchObject({ pace: 0.2, apart: finishOf(SAND).apart });
    expect([SAND, SCAN, PAINT].map((c) => finishOf(c).pace)).toEqual([0.1, 0.3, 0.6]);
    expect(ORDER).toEqual(['sand', 'paint', 'scan']);
  });
});
