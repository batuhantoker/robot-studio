/** How an arm gets off a part again from any place on it. */
import { describe, expect, it } from 'vitest';
import type { Leg, Stop } from '@/core/site/robots/arm/types';
import { Trail, trails } from '@/core/site/robots/cover/trail';

/** Three rows of five places. */
const rows = { us: [0, 0.25, 0.5, 0.75, 1], vs: [0, 0.5, 1], of: new Int32Array(0), lead: 1 };
const free = (...shut: number[]) => (a: number, b: number) => !shut.includes(a) && !shut.includes(b);

describe('the way back from place to place', () => {
  const back = (next: Int32Array, from: number) => {
    const all = [from];
    while (next[all.at(-1)!] !== all.at(-1)) all.push(next[all.at(-1)!]);
    return all;
  };

  it('is the short one to the first of those that hang together', () => {
    const next = trails(rows, [7, 0], () => true);
    expect(back(next, 7)).toEqual([7]);
    expect(back(next, 6)).toEqual([6, 7]);
    expect(back(next, 14)).toHaveLength(4);
    expect(back(next, 0).at(-1)).toBe(7);
  });

  it('goes round where there is no going on, ends elsewhere for what is cut off, and isn’t there where the arm can’t work', () => {
    expect(back(trails(rows, [5], free(6, 11)), 10)).toEqual([10, 5]);
    expect(back(trails(rows, [5], free(6, 11)), 7)).toEqual([7, 2, 1, 0, 5]);
    const cut = trails(rows, [1, 3, 0, 4], free(2, 7, 12));
    expect([back(cut, 10).at(-1), back(cut, 14).at(-1)]).toEqual([1, 3]);
    expect([2, 7, 12].map((at) => cut[at])).toEqual([-1, -1, -1]);
  });
});

describe('an arm on a part', () => {
  /** Lifted off a place it is at the number of that, one up; the middle column is no good. */
  const shut = [2, 7, 12], ready = [[-1, 0]], trail = () => new Trail({ rows, pose: (at) => (shut.includes(at) ? null : [at, 0]), above: (at) => [at, 1], follows: free(...shut), off: (at) => at, ready: () => ready });
  const rest: Stop = { out: [[-5, 5]], lean: 0 }, leg = (from: number[], to: number[]): Leg => ({ time: 1, at: (t) => from.map((v, k) => v + t * (to[k] - v)) });

  it('goes off it where that is nearest to where it is ready, as long as it hasn’t come on to it', () => {
    const { over, ready: then } = trail().back(11);
    expect([over.length, over[0], over.at(-1), then]).toEqual([4, [11, 1], [0, 1], ready]);
  });

  it('goes back the way it came from then on, wherever that was', () => {
    const its = trail();
    its.enters(11, rest, leg([-5, 5], [11, 0]));
    const { over, ready: then } = its.back(1), xs = over.map(([x]) => x);
    expect(xs.slice(0, 3)).toEqual([1, 6, 11]);
    expect([over.at(-1), then]).toEqual([rest.out[0], []]);
    expect(over.at(-1)).toBe(rest.out[0]);
    expect(xs.slice(2)).toEqual([...xs.slice(2)].sort((a, b) => b - a));
    // Only the first way on to it counts.
    its.enters(0, rest, leg([-5, 5], [0, 0]));
    expect(its.back(1).over[2][0]).toBe(11);
  });

  it('goes back over the part it came from as well, where it went on from there', () => {
    const its = trail(), there: Stop = { out: [[1, 0], [1, 1]], lean: 0, back: () => its.back(1) };
    its.enters(0, rest, leg([-5, 5], [0, 0]));
    its.enters(4, there, leg([1, 0], [4, 0]));
    const { over, ready: then } = its.back(9);
    expect(over.slice(0, 2)).toEqual([[9, 1], [4, 1]]);
    expect(over).toContain(there.out[1]);
    expect(over).toContainEqual([0, 1]);
    expect([over.at(-1), then]).toEqual([rest.out[0], []]);
  });
});
