/** Drawings of what is written down as boxes and drums, and what the drawing of any product has to keep to. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { products, whatOf } from '@/core/site/products/all';
import type { ProductData } from '@/core/site/products/made/data';
import { made } from '@/core/site/products/made/make';
import { upTo } from '@/core/site/products/steps';
import { drawBodies } from '@/scene/site/products/bodies';
import { drawPart, drawWhole } from '@/scene/site/products/draw';
import { drawRiding } from '@/scene/site/products/skid';
import { Sheets } from '../../../support/site/sheets';

const STOOL: ProductData = {
  name: 'Stool',
  parts: {
    legs: { size: [0.4, 0.4, 0.5], at: [0, 0, 0], mass: 4, shapes: [{ frame: [0.4, 0.4, 0.5], thick: 0.02 }] },
    seat: { size: [0.4, 0.4, 0.05], at: [0, 0, 0.5], mass: 2, shapes: [{ drum: [0.4, 0.05] }], color: '#aa3322' },
    bar: { size: [0.3, 0.06, 0.06], at: [0, 0, 0.2], mass: 1, shapes: [{ drum: [0.06, 0.3], axis: 'x' }] }, pin: { size: [0.06, 0.3, 0.06], at: [0, 0, 0.3], mass: 1, shapes: [{ drum: [0.06, 0.3], axis: 'y' }] },
  },
  welds: [{ part: 'bar', to: 'legs', edges: ['top'] }],
};
const stool = made('stool', STOOL), draw = drawBodies(stool), group = (all: THREE.Object3D[]) => new THREE.Group().add(...all);
const box = (o: THREE.Object3D) => { const { min, max } = new THREE.Box3().setFromObject(o, true); return [...min.toArray(), ...max.toArray()].map((v) => +v.toFixed(4) + 0); };
const paintOf = (part: string, done: string[]) => ((draw(part, done)[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString();

describe('boxes and drums', () => {
  it('are drawn as large as they are and where they are, whichever way a drum lies', () => {
    expect(['legs', 'seat', 'bar', 'pin'].map((id) => box(group(draw(id, []))))).toEqual([[-0.2, -0.2, 0, 0.2, 0.2, 0.5], [-0.2, -0.2, 0.5, 0.2, 0.2, 0.55], [-0.15, -0.03, 0.2, 0.15, 0.03, 0.26], [-0.03, -0.15, 0.3, 0.03, 0.15, 0.36]]);
  });

  it('are closed, and seen from outside', () => {
    for (const id of stool.pieces) for (const o of draw(id, [])) {
      const { index, attributes: { position, normal } } = (o as THREE.Mesh).geometry, at = (k: number) => new THREE.Vector3().fromBufferAttribute(position, index!.getX(k)), out = (k: number) => new THREE.Vector3().fromBufferAttribute(normal, index!.getX(k));
      let volume = 0;
      for (let i = 0; i < index!.count; i += 3) {
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)], flat = b.clone().sub(a).cross(c.clone().sub(a));
        volume += a.dot(b.clone().cross(c)) / 6;
        expect(flat.dot(out(i))).toBeGreaterThan(0);
      }
      const size = new THREE.Box3().setFromObject(o, true).getSize(new THREE.Vector3()), full = size.x * size.y * size.z;
      expect(volume, id).toBeGreaterThan(0.7 * full);
      expect(volume, id).toBeLessThan(full);
    }
  });

  it('have the paint of the whole as far as that has come, or their own; what comes later than the coats is never bare', () => {
    const [bare, primed, red] = [[], ['primed'], ['primed', 'painted-red']].map((done) => paintOf('legs', done));
    expect(new Set([bare, primed, red]).size).toBe(3);
    expect([paintOf('seat', []), paintOf('seat', ['primed', 'painted-red'])]).toEqual(['aa3322', 'aa3322']);
    expect([paintOf('pin', []), paintOf('pin', ['primed', 'painted-red'])]).toEqual([paintOf('pin', []), paintOf('pin', [])]);
    expect(paintOf('pin', [])).not.toBe(bare);
  });
});

describe.each(products().map((p) => [p.id, p] as const))('the drawing of a %s', (_, product) => {
  it('has at most 40,000 triangles and 4 meshes at every step, and more on it with every part', () => {
    let before = 0;
    for (const step of product.steps) {
      const g = drawWhole(product, upTo(product, step)), meshes = g.children.filter((o) => o instanceof THREE.Mesh).length, triangles = new Sheets(g).tris.length;
      expect([step, meshes <= 4, triangles <= 40_000, step in product.parts ? triangles > before : true]).toEqual([step, true, true, true]);
      before = triangles;
    }
  });

  it('has each part in the box that is said of it', () => {
    for (const id of product.pieces) {
      const { size: [l, w, h] } = product.parts[id];
      expect([id, ...box(drawPart(whatOf(product, id)))]).toEqual([id, ...[-l / 2, -w / 2, 0, l / 2, w / 2, h].map((v) => expect.closeTo(v, 2))]);
    }
  });

  it('stands on the posts of its skid', () => {
    const all = new Sheets(drawRiding(product.id, upTo(product, product.steps[0])));
    for (const x of product.feet) for (const s of [1, -1]) {
      const posts = all.tris.flatMap(({ a, b, c }) => [a, b, c]).filter((p) => Math.abs(p.x - x) < 0.061 && s * p.y > 0 && Math.abs(p.z - 0.25) < 1e-6);
      expect(posts.length, `${x} ${s}`).toBeGreaterThan(3);
      expect(Math.max(...posts.map((p) => Math.abs(p.y)))).toBeLessThan(product.box[1][1]);
    }
  });
});
