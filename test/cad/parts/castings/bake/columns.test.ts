/** Whole numbers stored so that they zip well. */
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { fromColumns, toColumns } from '@/cad/parts/castings/bake/columns';

const next = rng(2), many = (n: number, from: number, to: number) => Array.from({ length: n }, () => Math.floor(from + (to - from) * next()));

describe('rows of whole numbers', () => {
  it('come back as they were, whatever they are', () => {
    const at = Uint16Array.from([0, 65535, 0, 32768, 32767, 1, ...many(600, 0, 65536)]), facing = Int16Array.from([-32768, 32767, 32767, -32768, 0, -1, ...many(600, -32768, 32768)]), index = Uint32Array.from([0, 2 ** 24 - 1, 0, 70000, 65535, 65536, ...many(600, 0, 2 ** 24)]);
    expect(fromColumns(toColumns(at, 3, 2), new Uint16Array(at.length), 3, 2)).toEqual(at);
    expect(fromColumns(toColumns(facing, 2, 2), new Int16Array(facing.length), 2, 2)).toEqual(facing);
    expect(fromColumns(toColumns(index, 3, 3), new Uint32Array(index.length), 3, 3)).toEqual(index);
    expect(toColumns(new Uint32Array(0), 3, 3)).toHaveLength(0);
  });

  it('zip far better than they do as they are where neighbours are alike', () => {
    const wave = Uint16Array.from({ length: 9000 }, (_, i) => 30000 + 20000 * Math.sin(i / 700) + 5000 * (i % 3)), size = (b: Uint8Array) => gzipSync(b).length;
    expect(size(toColumns(wave, 3, 2))).toBeLessThan(0.4 * size(new Uint8Array(wave.buffer)));
  });
});
