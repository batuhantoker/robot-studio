/** Triangles that make up one surface: they go on over soft edges, and end at creases. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { surfacesOf } from '@/cad/materials/paint/surfaces';

const found = (shape: THREE.BufferGeometry, matrix = new THREE.Matrix4()) => surfacesOf((shape.index ? shape.toNonIndexed() : shape).attributes.position.array, matrix);
/** Two strips along y that meet at so many degrees. */
function bent(degrees: number): THREE.BufferGeometry {
  const a = (degrees * Math.PI) / 180, x = 1 + Math.cos(a), z = Math.sin(a), quad = (p: number[][]) => [p[0], p[1], p[2], p[0], p[2], p[3]].flat();
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...quad([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]), ...quad([[1, 0, 0], [x, 0, z], [x, 1, z], [1, 1, 0]])], 3));
}

describe('the surfaces of a shape', () => {
  it('are the six sides of a box, and the round side of a drum with its two ends', () => {
    expect([found(new THREE.BoxGeometry()).boxes.size, found(new THREE.CylinderGeometry(1, 1, 2, 48)).boxes.size]).toEqual([6, 3]);
  });

  it('go on where it turns a little, and end where it turns by more than 30 degrees', () => {
    expect([0, 20, 29, 31, 90].map((degrees) => found(bent(degrees)).boxes.size)).toEqual([1, 1, 1, 2, 2]);
  });

  it('have every triangle in one, and their boxes where they are put', () => {
    const { of, boxes } = found(new THREE.BoxGeometry(2, 2, 2), new THREE.Matrix4().makeTranslation(5, 0, 0));
    expect([of.length, new Set(of).size, [...of].every((one) => boxes.has(one))]).toEqual([12, 6, true]);
    expect([...boxes.values()].map(({ min, max }) => [min.x, max.x]).sort((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual([[4, 4], [4, 6], [4, 6], [4, 6], [4, 6], [6, 6]]);
  });
});
