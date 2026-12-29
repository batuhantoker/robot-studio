/** The shapes robots are drawn from: one lot for all of a kind, which goes with the last of them. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { type Piece, borrowed, returned } from '@/scene/viewport/whole/shapes';

/** Two boxes, one of them on another part and further off. */
const pieces = (size = 1, off = 2): Piece[] => [0, 1].map((part) => ({ part, shape: new THREE.BoxGeometry(size, 1, 1), by: new THREE.Matrix4().makeTranslation(part * off, 0, 0) }));
const freed = (of: { all: THREE.BufferGeometry }) => { const is = { n: 0 }; of.all.addEventListener('dispose', () => is.n++); return is; };

describe('the shapes of robots', () => {
  it('are the same for two of a kind, and others for one that differs in anything', () => {
    const [one, two, larger, wider] = [pieces(), pieces(), pieces(1.01), pieces(1, 2.01)].map(borrowed);
    expect(two.all).toBe(one.all);
    expect(new Set([one.all, larger.all, wider.all]).size).toBe(3);
    expect(one.boxes.map((b) => [b.min.x, b.max.x])).toEqual([[-0.5, 0.5], [1.5, 2.5]]);
    for (const shape of [one, two, larger, wider]) returned(shape);
  });

  it('stay until the last robot that has them is gone, and are made anew for the next', () => {
    const [one, two] = [pieces(), pieces()].map(borrowed), is = freed(one);
    returned(one);
    expect([is.n, borrowed(pieces()).all === one.all]).toEqual([0, true]);
    returned(two);
    returned(two);
    expect(is.n).toBe(1);
    const next = borrowed(pieces());
    expect(next.all).not.toBe(one.all);
    returned(next);
  });
});
