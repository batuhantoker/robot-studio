/** What an arm can do in one go: the longest run first, and of those as long the ones that turn it the least. */
import { describe, expect, it } from 'vitest';
import type { Arm } from '@/core/site/robots/arm/types';
import type { Holding } from '@/core/site/robots/line/seams/holding';
import { runsOf } from '@/core/site/robots/line/seams/runs';

const joint = { type: 'hinge', limits: [-10, 10] }, slide = { type: 'slide', axis: [0, 0, 1], limits: [-1, 1] };
/** A slide first, so that there is nothing to turn round to face a place. */
const arm = { ready: [0, 0, 0], others: [[0, 3, 0]], chain: { base: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, tip: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, joints: [slide, joint, joint].map((j) => ({ axis: [0, 0, 1], fixed: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, q0: 0, ...j })) } } as unknown as Arm;

type Holds = (i: number, turn: number, from: readonly number[]) => number[] | null;
function all(holds: Holds, some = [4, 5, 6, 7, 8], turns = 1, passes = () => {}) {
  const holding = { turns, once: 4, at: () => [1, 0, 0], holds: (i: number, _: number, turn: number, from: readonly number[]) => { const q = holds(i, turn, from); return q && [q]; } } as unknown as Holding;
  let moments = 0;
  const work = runsOf(arm, holding, some, 0);
  for (let is = work.next(); ; moments++, passes(), is = work.next()) if (is.done) return { moments, runs: is.value.map((run) => run.map((h) => h.i)), poses: is.value.map((run) => run[0].poses[0]) };
}

describe('the runs of an arm', () => {
  it('are all of a seam where nothing stops it, and only once for each way of standing', () => {
    expect(all((i) => [0.1 * i, 0.5, 0]).runs).toEqual([[4, 5, 6, 7, 8]]);
  });

  it('take a moment for every few things that are looked at', () => {
    let looks = 0, most = 0;
    const long = Array.from({ length: 40 }, (_, i) => i), { runs, moments } = all(() => { looks++; return [0, 0.5, 0]; }, long, 1, () => { most = Math.max(most, looks); looks = 0; });
    expect([runs, most, moments]).toEqual([[long], 4, 19]);
  });

  it('are cut where it doesn’t get to something, or would have to stand another way', () => {
    expect(all((i) => (i === 6 ? null : [0, 0, 0])).runs).toEqual([[4, 5], [7, 8]]);
    expect(all((i) => [0, i < 7 ? 0 : 2, 0]).runs).toEqual([[4, 5, 6], [7, 8]]);
  });

  it('begin with the way that keeps its joints nearest to how they are when it is ready', () => {
    // It stays on the side it comes from.
    const { runs, poses } = all((_, __, from) => [0, from[1] > 1.5 ? 2.6 : 0.2, 0]);
    expect([runs, poses]).toEqual([[[4, 5, 6, 7, 8], [4, 5, 6, 7, 8]], [[0, 0.2, 0], [0, 2.6, 0]]]);
  });

  it('try every way to turn the tool, the first of them first', () => {
    const { runs, poses } = all((i, turn) => (turn || i < 7 ? [0, 0.2 * turn, 0] : null), undefined, 3);
    expect(runs).toEqual([[4, 5, 6, 7, 8], [4, 5, 6, 7, 8], [4, 5, 6]]);
    expect(poses.map(([, v]) => v)).toEqual([0.2, 0.4, 0]);
  });

  it('have no whole turn too many in any joint', () => {
    const { runs, poses } = all((_, __, from) => (from[0] ? [...from] : [1, 2 * Math.PI + 0.3, -6]));
    expect([runs, poses[0].map((v) => +v.toFixed(3))]).toEqual([[[4, 5, 6, 7, 8]], [1, 0.3, 0.283]]);
  });
});
