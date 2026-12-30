/** Things done one after the other without backing off, and the way out from each of them. */
import { describe, expect, it } from 'vitest';
import type { Arm } from '@/core/site/robots/arm/types';
import { before, chained, thereAndBack } from '@/core/site/robots/line/seams/chain';
import type { Held, Holding } from '@/core/site/robots/line/seams/holding';

const I = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] };
/** Its one joint slides, so that a pose is a place. */
const arm = { chain: { base: I, tip: I, joints: [{ type: 'slide', axis: [1, 0, 0], fixed: I, limits: [-99, 99], q0: 0 }] }, tool: { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0 } } as unknown as Arm;

/** At 0, 1, 2 and so on; `shut` have no way out of their own, and none leads over a `gap`. */
function holding({ shut = [], gap = -1 }: { shut?: number[]; gap?: number } = {}) {
  const asked: number[] = [];
  const is: Partial<Holding> = {
    links: ({ i, poses }, b) => (b.i === gap ? null : [poses.at(-1)!, [i + 0.5], b.poses[0]]),
    leaves: ({ i, poses }, _, isEnd) => { asked.push(i); return shut.includes(i) ? null : { out: [isEnd ? poses.at(-1)! : poses[0], [i + 100]], further: [[i + 200]] }; },
  };
  return { is: is as Holding, asked };
}
const spots = (n: number): Held[] => Array.from({ length: n }, (_, i) => ({ i, turn: 0, poses: [[i]] }));

describe('a chain', () => {
  it('goes straight from one to the next, and only asks for a way out where one is wanted', () => {
    const { is, asked } = holding(), [chain, ...rest] = chained(arm, is, spots(3), 0);
    expect([rest.length, chain.map((d) => d.i), chain.map((d) => d.hop?.leg.at(9))]).toEqual([0, [0, 1, 2], [undefined, [1], [2]]]);
    expect(chain[1].hop!.after).toBe(chain[0]);
    expect(chain[1].from).toBe(chain[1].to);
    expect(before(chain[2]).map(({ at, to }) => [at, to])).toEqual([[chain[1].to, chain[2].from], [chain[0].to, chain[1].from]]);
    expect(asked).toEqual([]);
    expect([chain[2].to.out, chain[2].to.further]).toEqual([[[2], [102]], [[202]]]);
    expect([chain[2].to.out.length, asked]).toEqual([2, [2]]);
  });

  it('gets out along its neighbours where it can’t by itself', () => {
    const { is } = holding({ shut: [1, 2, 3] }), [chain] = chained(arm, is, spots(5), 0);
    expect(chain[1].to.out).toEqual([[1], [0.5], [0], [100]]);
    expect(chain[3].to.out).toEqual([[3], [3.5], [4], [104]]);
    expect(chained(arm, holding({ shut: [0, 1] }).is, spots(2), 0)[0][0].to.out).toEqual([[0]]);
  });

  it('ends where no way leads on, and another begins', () => {
    const [a, b] = chained(arm, holding({ gap: 2 }).is, spots(4), 0);
    expect([a, b].map((c) => c.map((d) => d.i))).toEqual([[0, 1], [2, 3]]);
    expect(b[0].hop).toBeUndefined();
  });

  it('can be done there and back, over what lies in between, to come out where it got in', () => {
    const [chain] = chained(arm, holding().is, spots(5), 0), is = (last: boolean, some = chain) => thereAndBack(arm, chain, some, last), order = (last: boolean, some = chain) => is(last, some).map((d) => d.i);
    expect([order(false), order(true), order(false, [chain[1], chain[2], chain[4]])]).toEqual([[0, 2, 4, 3, 1], [4, 2, 0, 1, 3], [1, 4, 2]]);
    const both = is(false);
    expect(both.map((d) => d.hop?.by)).toEqual([undefined, [[0], [0.5], [1], [1.5], [2]], [[2], [2.5], [3], [3.5], [4]], [[4], [3.5], [3]], [[3], [2.5], [2], [1.5], [1]]]);
    expect(both.map((d) => d.hop?.leg.at(99))).toEqual([undefined, [2], [4], [3], [1]]);
    // The same places as before, so that ways found there still count.
    expect(both.every((d) => d.from === chain[d.i].from && d.to === chain[d.i].to)).toBe(true);
    expect(before(both[4]).map(({ at }) => at)).toEqual([3, 4, 2, 0].map((i) => chain[i].to));
  });

  it('has two ends for what is done along a way, and comes out at either', () => {
    const along: Held[] = [0, 1].map((i) => ({ i, turn: 0, poses: [[i], [i + 0.2], [i + 0.4]] })), { is } = holding({ shut: [1] }), [[first, second]] = chained(arm, is, along, 0);
    expect(first.along!.at(99)).toEqual([0.4]);
    expect([first.from.out, first.to.out]).toEqual([[[0], [100]], [[0.4], [100]]]);
    expect([before(first), before(second).map(({ at, leg, to }) => [at.out[0], leg.at(99), to.out[0]])]).toEqual([[], [[[0.4], [1], [1]], [[0], [0.4], [0.4]]]]);
    // Back over where it has been.
    expect(second.to.out).toEqual([[1.4], [1.2], [1], [0.5], [0.4], [100]]);
    expect(second.hop!.after).toBe(first);
  });
});
