/** Drawings of a product that is like another one, in its own size, and what becomes of them once nobody builds it any more. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { knows, productOf, whatOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { upTo } from '@/core/site/products/steps';
import { Plant } from '@/core/site/run/plant';
import { GoodsView } from '@/scene/site/goods/view';
import { drawPart, drawWhole } from '@/scene/site/products/draw';
import { forget, keep } from '@/scene/site/products/kept';
import { item, site } from '../../../support/site/made';
import { Sheets } from '../../../support/site/sheets';

const own = (data: OwnData) => { const id = idOf(data); knows({ [id]: data }); return productOf(id); };
const SUV = own({ like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] }), DONE = upTo(CAR, 'checked', 'red');
const meshes = (root: THREE.Object3D) => { const all: THREE.Mesh[] = []; root.traverse((o) => (o as THREE.Mesh).isMesh && all.push(o as THREE.Mesh)); return all; };
const boxOf = (root: THREE.Object3D) => { const { min, max } = new THREE.Box3().setFromObject(root, true); return { min, max }; };
/** Its volume, which is only above 0 while its triangles go round the right way. */
function volume(root: THREE.Object3D): number {
  let sum = 0;
  for (const { a, b, c } of new Sheets(root).tris) sum += a.dot(b.clone().cross(c)) / 6;
  return sum;
}

describe('a larger car', () => {
  it('is drawn as the other one is, as large as it is', () => {
    const was = drawWhole(CAR, DONE), now = drawWhole(SUV, DONE), [a, b] = [boxOf(was), boxOf(now)];
    expect([meshes(now).length, new Sheets(now).tris.length]).toEqual([meshes(was).length, new Sheets(was).tris.length]);
    expect([b.max.x / a.max.x, b.min.x / a.min.x, b.max.y / a.max.y, b.max.z / a.max.z].map((v) => +v.toFixed(2))).toEqual([1.12, 1.13, 1.07, 1.27]);
    expect(b.min.z).toBeCloseTo(a.min.z, 3);
  });

  it('is as closed as that, on both sides', () => {
    for (const part of ['wheel-front-left', 'wheel-front-right', 'bumper-front', 'door-front-left', 'door-front-right']) {
      const [was, now] = [CAR, SUV].map((p) => volume(drawPart(whatOf(p, part))));
      expect(Math.sign(now), part).toBe(Math.sign(was));
      expect(Math.abs(now), part).toBeGreaterThan(0.9 * Math.abs(was));
    }
  });

  it('is smooth where that is: whatever faces out still does', () => {
    for (const { geometry: { index, attributes: { position, normal } } } of meshes(drawWhole(SUV, DONE))) {
      const at = (from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | THREE.GLBufferAttribute, k: number) => new THREE.Vector3().fromBufferAttribute(from as THREE.BufferAttribute, index ? index.getX(k) : k);
      let off = 0, all = 0;
      for (let i = 0; i < (index ?? position).count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => at(position, i + k)), flat = b.sub(a).cross(c.sub(a));
        if (flat.length() < 1e-9) continue;
        all++;
        if (flat.normalize().dot(at(normal, i).normalize()) < 0) off++;
      }
      expect(off / all).toBeLessThan(0.01);
    }
  });
});

describe('what is kept of them', () => {
  it('is made once, and goes with the product, but never with a ready-made one', () => {
    const shape = (root: THREE.Object3D) => meshes(root)[0].geometry, cars = shape(drawWhole(CAR, DONE)), suvs = shape(drawWhole(SUV, DONE)), gone = [vi.fn(), vi.fn()];
    [cars, suvs].forEach((g, i) => g.addEventListener('dispose', gone[i]));
    expect(shape(drawWhole(SUV, DONE))).toBe(suvs);
    forget(new Set([SUV.id]));
    expect(shape(drawWhole(SUV, DONE))).toBe(suvs);
    forget(new Set());
    expect(gone.map((fn) => fn.mock.calls.length)).toEqual([0, 1]);
    expect([shape(drawWhole(SUV, DONE)) === suvs, shape(drawWhole(CAR, DONE)) === cars]).toEqual([false, true]);
  });

  it('is kept by what it looks like', () => {
    const make = vi.fn(() => ({})), id = idOf({ like: 'car', name: 'Van' });
    expect(keep(id, 'van red', make)).toBe(keep(id, 'van red', make));
    expect(keep(id, 'van blue', make)).not.toBe(keep(id, 'van red', make));
    expect(make).toHaveBeenCalledTimes(2);
  });

  it('goes from the stage as well, once that has the product no more and none is left on it', () => {
    const data: OwnData = { like: 'car', name: 'Taxi', size: [4.2, 1.8, 1.4] }, id = idOf(data);
    knows({ [id]: data });
    const line = (product: string) => site(item('station-1', 0, 0, 0, { product, first: 'roof' })), plant = new Plant({ ...line(id), products: { [id]: data } }), view = new GoodsView();
    const drawn = () => view.group.children.filter((o) => o.children.some((c) => (c as THREE.InstancedMesh).isInstancedMesh && (c as THREE.InstancedMesh).count)).length;
    const shows = () => { plant.advance(1 / 60); view.pose(plant); };
    shows();
    expect(drawn()).toBe(1);
    const all = view.group.children.length;
    plant.refit(line('car'));
    shows();
    // The new one is drawn, and nothing is left of the other.
    expect([drawn(), view.group.children.length]).toEqual([1, all]);
  });
});
