import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { describe, expect, it } from 'vitest';
import { cover } from '@/core/collision/pieces/cover';
import { type PlacedMesh, type Surface, join } from '@/core/collision/pieces/surface';
import { rng } from '@/core/math/random/rng';

/** A box of twelve triangles from one corner to the other. */
function box(lo: number[], hi: number[], turn = new THREE.Matrix4()): PlacedMesh {
  const g = new THREE.BoxGeometry(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const at = new THREE.Matrix4().makeTranslation((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
  return { mesh: { vertices: g.attributes.position.array, faces: g.index!.array }, places: [turn.clone().multiply(at).elements] };
}
function rod(r: number, length: number): PlacedMesh {
  const g = new THREE.CylinderGeometry(r, r, length, 48);
  return { mesh: { vertices: g.attributes.position.array, faces: g.index!.array }, places: [new THREE.Matrix4().elements] };
}
/** Two walls on a floor: 200 x 100 x 100 mm, 10 mm thick, open on top. */
const channel = (turn?: THREE.Matrix4) => join([box([0, 0, 0], [0.2, 0.1, 0.01], turn), box([0, 0, 0], [0.01, 0.1, 0.1], turn), box([0.19, 0, 0], [0.2, 0.1, 0.1], turn)]);

const vectors = (p: ArrayLike<number>) => Array.from({ length: p.length / 3 }, (_, i) => new THREE.Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]));
/** How far (m) a point is outside the nearest of the pieces; negative inside. */
function outside(pieces: ArrayLike<number>[]) {
  const hulls = pieces.map((p) => new ConvexHull().setFromPoints(vectors(p)));
  return (q: THREE.Vector3) => Math.min(...hulls.map((h) => Math.max(...h.faces.map((f) => f.normal.dot(q) - f.constant))));
}
/** Points all over a surface, most of them far from any corner. */
function* samples({ points, faces }: Surface, n: number) {
  const next = rng(2), corner = vectors(points);
  for (let i = 0; i < n; i++) {
    const t = 3 * Math.floor(next() * (faces.length / 3)), u = next(), v = next() * (1 - u), [a, b, c] = [0, 1, 2].map((k) => corner[faces[t + k]]);
    yield a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v);
  }
}

describe('meshes joined into one surface', () => {
  it('stand where they are drawn, once for each copy', () => {
    const { mesh } = box([0, 0, 0], [1, 1, 1]), places = [0, 5].map((x) => new THREE.Matrix4().makeTranslation(x, 0, 0).elements);
    const { points, faces } = join([{ mesh, places }]);
    // The geometry has each corner three times, once per side.
    expect([points.length / 3, faces.length / 3]).toEqual([16, 24]);
    expect([...new Set(points.filter((_, i) => i % 3 === 0))].sort((a, b) => a - b)).toEqual([-0.5, 0.5, 4.5, 5.5]);
  });

  it('are the same with and without an index', () => {
    const { mesh, places } = box([0, 0, 0], [1, 2, 3]), { vertices, faces } = mesh;
    const soup = Float32Array.from(Array.from(faces!).flatMap((i) => [vertices[3 * i], vertices[3 * i + 1], vertices[3 * i + 2]]));
    const [a, b] = [join([{ mesh, places }]), join([{ mesh: { vertices: soup }, places }])];
    const corners = ({ points, faces: f }: Surface) => Array.from(f, (i) => points.slice(3 * i, 3 * i + 3).join());
    expect(corners(b)).toEqual(corners(a));
  });
});

describe('the pieces that cover a surface', () => {
  it.each([
    ['a small box', [box([0, 0, 0], [0.05, 0.04, 0.03])]],
    ['a large one', [box([0, 0, 0], [0.2, 0.2, 0.2])]],
    ['one of two halves', [box([0, 0, 0], [0.1, 0.1, 0.1]), box([0.1, 0, 0], [0.2, 0.1, 0.1])]],
    ['a rod', [rod(0.05, 0.5)]],
  ])('are one for %s, which has no hollow', (_, meshes) => {
    expect(cover([join(meshes)])[0]).toHaveLength(1);
  });

  it('are none where nothing is drawn, and the other bodies keep theirs', () => {
    const nowhere = { mesh: { vertices: Array(9).fill(NaN) }, places: [new THREE.Matrix4().elements] };
    expect(cover([join([]), join([box([0, 0, 0], [0.05, 0.04, 0.03])]), join([nowhere])]).map((p) => p.length)).toEqual([0, 1, 0]);
    expect(cover([])).toEqual([]);
  });

  it.each([['upright', undefined], ['turned', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5, 0.7, 0.2))]])('leave the hollow of a channel open: %s', (_, turn) => {
    const surface = channel(turn), [pieces] = cover([surface]), out = outside(pieces);
    const middle = new THREE.Vector3(0.1, 0.05, 0.06), whole = outside([surface.points]);
    if (turn) middle.applyMatrix4(turn);
    expect(whole(middle)).toBeLessThan(-0.03);
    expect(out(middle)).toBeGreaterThan(0.03);
    // Its triangles are far larger than the pieces, so most of these points lie where a cut went through one.
    for (const q of samples(surface, 2000)) expect(out(q)).toBeLessThan(0.001);
  });

  it('are spent where they save the most, over all bodies of a robot', () => {
    const bodies = Array.from({ length: 30 }, (_, i) => (i < 3 ? channel() : join([box([0, 0, 0], [0.05, 0.04, 0.03])])));
    const pieces = cover(bodies).map((p) => p.length), sum = pieces.reduce((a, b) => a + b);
    expect(pieces.slice(3).every((n) => n === 1)).toBe(true);
    expect(Math.min(...pieces.slice(0, 3))).toBeGreaterThan(2);
    expect(sum).toBeLessThanOrEqual(30 + 40);
  });

  it('cover a body that is all one sheet', () => {
    const sheet = join([{ mesh: { vertices: [0, 0, 0, 0.3, 0, 0.1, 0.3, 0.2, 0.1, 0, 0.2, 0], faces: [0, 1, 2, 0, 2, 3] }, places: [new THREE.Matrix4().elements] }]);
    const [pieces] = cover([sheet]), out = outside(pieces);
    for (const q of samples(sheet, 500)) expect(out(q)).toBeLessThan(0.0005);
  });
});
