/** Which corners of a shape are one: models come as loose triangles, whose corners only lie together. */
import type * as THREE from 'three';

type Position = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

/** Slots for so many entries: a power of two, half of them free at least. */
export const slotsFor = (n: number): number => 2 ** Math.ceil(Math.log2(2 * n + 2));

/** Three numbers for each corner, however they are kept. */
export const cornersOf = (p: Position): ArrayLike<number> =>
  'isInterleavedBufferAttribute' in p || p.normalized || p.itemSize !== 3 ? Array.from({ length: 3 * p.count }, (_, i) => p.getComponent(Math.floor(i / 3), i % 3)) : p.array;

/** The number of its spot for every corner: the same for those in one cell of a grid (cells per m). */
export function spotsOf(at: ArrayLike<number>, grid: number): Int32Array {
  const count = at.length / 3, mask = slotsFor(count) - 1, slots = new Int32Array(mask + 1), cells = new Float64Array(3 * count), spots = new Int32Array(count);
  let n = 0;
  for (let i = 0; i < count; i++) {
    const x = Math.round(at[3 * i] * grid), y = Math.round(at[3 * i + 1] * grid), z = Math.round(at[3 * i + 2] * grid);
    let s = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask;
    for (; slots[s]; s = (s + 1) & mask) {
      const k = 3 * (slots[s] - 1);
      if (cells[k] === x && cells[k + 1] === y && cells[k + 2] === z) break;
    }
    if (!slots[s]) {
      [cells[3 * n], cells[3 * n + 1], cells[3 * n + 2]] = [x, y, z];
      slots[s] = ++n;
    }
    spots[i] = slots[s] - 1;
  }
  return spots;
}
