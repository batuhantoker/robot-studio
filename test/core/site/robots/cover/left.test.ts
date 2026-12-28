/** What is left of a part for one who goes over it. */
import { describe, expect, it } from 'vitest';
import { type Goes, left } from '@/core/site/robots/cover/left';
import { finishOf } from '@/core/site/surface/finishes';

const N = 10, ROWS = 3, ALL = N * ROWS, none = new Uint8Array(ALL);
const even = (n: number) => Array.from({ length: n }, (_, i) => i / (n - 1));
/** Ten places in each of three rows, a dot at every place, and somebody who stands at its left end. */
const goes = (more: Partial<Goes> = {}): Goes => ({
  rows: { us: even(N), vs: even(ROWS), of: Int32Array.from({ length: ALL }, (_, i) => i), lead: 1 }, finish: finishOf({ does: 'sand', wide: 0.07 }),
  far: (at) => (at % N) / (N - 1), follows: () => true, ...more,
});
const got = (...places: number[]) => Array.from({ length: ALL }, (_, i) => (places.includes(i) ? 1 : 0));
const from = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

describe('what is left of a part', () => {
  it('is all of it to begin with, the highest row first', () => {
    expect(left(goes(), undefined, none, [])).toEqual([2, 1, 0].map((row) => ({ row, from: 0, to: N - 1 })));
  });

  it('is what hasn’t got enough, and a little before and after that', () => {
    expect(left(goes(), got(...from(0, 23), 28, 29), none, [])).toEqual([{ row: 2, from: 3, to: 8 }]);
    expect(left(goes(), got(...from(0, 28)), none, [])).toEqual([{ row: 2, from: 8, to: 9 }]);
    expect(left(goes(), got(...from(0, ALL - 1)), none, [])).toEqual([]);
  });

  it('is nothing where it has been once, whatever that gave', () => {
    const went = new Uint8Array(ALL).fill(1, 0, 20);
    expect(left(goes(), undefined, went, [])).toEqual([{ row: 2, from: 0, to: 9 }]);
    expect(left(goes(), undefined, went.fill(1), [])).toEqual([]);
  });

  it('ends where it doesn’t get to, and where it can’t go straight on', () => {
    const far = (at: number) => (at === 24 || at < 20 ? Infinity : 1), follows = (a: number, b: number) => far(b) < Infinity && a !== 26;
    expect(left(goes({ far, follows }), undefined, none, [])).toEqual([{ row: 2, from: 0, to: 3 }, { row: 2, from: 5, to: 6 }, { row: 2, from: 7, to: 9 }]);
  });

  it('leaves to somebody else what is nearer to them, unless they don’t get to it', () => {
    const right = { far: (u: number) => 1 - u }, low = { far: (u: number, v: number) => (v < 0.5 ? 1 - u : Infinity) };
    expect(left(goes(), undefined, none, [right])).toEqual([2, 1, 0].map((row) => ({ row, from: 0, to: 5 })));
    expect(left(goes(), undefined, none, [low]).map((s) => s.to)).toEqual([9, 9, 5]);
  });
});
