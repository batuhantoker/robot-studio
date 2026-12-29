/** Lists of numbers told apart by a short text: the same for the same ones, and another for whatever differs. */
import { describe, expect, it } from 'vitest';
import { Digest } from '@/core/math/random/digest';
import { rng } from '@/core/math/random/rng';

const of = (...lists: ArrayLike<number>[]): string => lists.reduce<Digest>((all, one) => all.add(one), new Digest()).text;
const list = (seed: number, n: number): number[] => Array.from({ length: n }, rng(seed));

describe('the digest of some numbers', () => {
  it('is the same for the same ones, and short', () => {
    const big = list(3, 4000);
    expect(of(big)).toBe(of([...big]));
    expect(of(new Float32Array(big))).toBe(of(new Float32Array(big)));
    expect(of(big).length).toBeLessThan(16);
  });

  it('is another where one of many is the least bit off, stands elsewhere, or is missing', () => {
    const big = list(4, 4000), off = [...big], moved = [...big];
    off[2500] += 1e-15;
    [moved[7], moved[8]] = [moved[8], moved[7]];
    expect(new Set([big, off, moved, big.slice(1), big.slice(0, -1), [...big, 0]].map((v) => of(v))).size).toBe(6);
  });

  it('knows where one list ends and the next begins', () => {
    expect(new Set([of([1, 2, 3]), of([1, 2], [3]), of([1], [2, 3]), of([1, 2, 3], []), of([], [1, 2, 3])]).size).toBe(5);
  });

  it('reads a part of a longer buffer as that part, whole numbers and fractions alike', () => {
    const all = new Float32Array(list(5, 90)), part = all.subarray(30, 60), whole = new Uint16Array([5, 6, 7, 8]);
    expect(of(part)).toBe(of(all.slice(30, 60)));
    expect(of(part)).not.toBe(of(all.subarray(29, 59)));
    expect(of(whole.subarray(1, 3))).toBe(of(new Uint32Array([6, 7])));
  });

  it('reads one that is kept only once, and tells it from others as well', () => {
    const kept = (list: ArrayLike<number>) => new Digest().keep(list).text, big = list(6, 400), [was, again] = [new Float32Array(big), new Float32Array(big)], text = kept(was);
    was[5] += 1;
    expect([kept(was), kept(again), kept(new Float32Array(was)) === text]).toEqual([text, text, false]);
  });

  it('is never shared by lists that differ, as far as a lot of them can tell', () => {
    const texts = new Set(Array.from({ length: 20000 }, (_, i) => of([i % 100, Math.floor(i / 100)])));
    expect(texts.size).toBe(20000);
  });
});
