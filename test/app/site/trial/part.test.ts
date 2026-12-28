/** How a stage does with a part that robots go all over, and which place is the best for one of them. */
import { describe, expect, it } from 'vitest';
import { type Done, bestOver, donePart } from '@/app/site/trial/part';
import type { Fit } from '@/core/site/robots/spot/cover/find';
import { countOf } from '@/core/site/surface/patch';
import type { Covers } from '@/core/site/surface/finishes';
import type { Work } from '@/core/site/surface/work';
import { staffed } from '../../../support/site/arms';
import { item } from '../../../support/site/made';

const SAND: Covers = { does: 'sand', wide: 0.067 }, PART = { part: 'panel', length: 0.5, width: 0.3, lean: 45, low: 0.6, every: 5 };
const bench = (x: number, set = {}) => staffed([item('holder-1', 0, 0, 0, PART)], { at: { x, y: 0, yaw: Math.PI }, set: { on: 'holder-1', ...set }, arm: { covers: SAND } });

describe('a part that is done with', () => {
  it('has so much of it done, after so long', () => {
    const plant = bench(0.7), done = donePart(plant, 'main') as Done, { last, n } = plant.memory('holder-1') as Work, { kind, it: its } = plant.layout.items.get('holder-1')!;
    expect(n).toBe(2);
    expect(done).toEqual({ share: last!.past[0].share, took: last!.took });
    expect(done.share).toBeGreaterThan(0.98);
    expect(done.share * countOf(kind.surface!(its)!)).toBeGreaterThan(300);
    // With all of the change, half of which is still to come.
    expect(Math.abs(done.took - plant.time - PART.every / 2)).toBeLessThan(1.1);
  });

  it('isn’t there when nobody comes to it, and it says why', () => {
    expect(donePart(bench(3), 'main')).toBe('Can’t reach Part holder');
    expect(donePart(bench(0.7), 'r9')).toBe('');
  });

  it('may take longer when it is gone over slowly', () => {
    const [slow, fast] = [20, 200].map((speed) => donePart(bench(0.7, { speed }), 'main') as Done);
    expect(slow.share).toBeGreaterThan(0.98);
    expect(slow.took).toBeGreaterThan(4 * fast.took);
  });
});

describe('the best place', () => {
  const fits = [0.9, 1, 0.5, 0.95, 0.8, 1, 1].map((gets, i): Fit => ({ at: { x: i, y: 0, yaw: 0 }, stand: 0, gets, takes: 100 }));
  function* found(all = fits, why = 'Can’t reach it'): Generator<Fit, string> { yield* all; return why; }
  /** What each gives in the end, by its number. */
  const best = async (isAlone: boolean, does: Record<number, Done | string>, all?: Fit[]) => {
    const asked: number[] = [], is = await bestOver(found(all), isAlone, async ({ at: { x } }) => { asked.push(x); return does[x] ?? 'Finds nothing to do'; });
    return { is: typeof is === 'string' ? is : is.at.x, asked };
  };

  it('is the first for one alone when it does there what it looked like', async () => {
    expect(await best(true, { 0: { share: 0.89, took: 90 }, 1: { share: 1, took: 80 } })).toEqual({ is: 0, asked: [0] });
    expect(await best(true, { 0: { share: 0.6, took: 90 }, 1: { share: 1, took: 80 } })).toEqual({ is: 1, asked: [0, 1] });
  });

  it('is the one of a few where most gets done, and then the quickest, where others work on the same part', async () => {
    const does = { 0: { share: 0.9, took: 90 }, 1: 'Can’t get past another robot', 2: { share: 0.998, took: 95 }, 3: { share: 1, took: 80 }, 4: { share: 1, took: 70 } };
    expect(await best(false, does)).toEqual({ is: 3, asked: [0, 1, 2, 3] });
    expect(await best(false, { 0: { share: 0.9, took: 90 }, 1: { share: 0.7, took: 10 } })).toEqual({ is: 0, asked: [0, 1, 2, 3, 4] });
  });

  it('is none where nothing gets done anywhere, and it says why', async () => {
    expect(await best(true, { 0: { share: 0, took: 9 }, 1: 'Can’t get past another robot' }, fits.slice(0, 2))).toEqual({ is: 'Can’t get past another robot', asked: [0, 1] });
    expect(await best(true, {}, [])).toEqual({ is: 'Can’t reach it', asked: [] });
  });
});
