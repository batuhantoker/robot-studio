/** What is being done to a car shows on it as far as it has come. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { craftOf } from '@/core/site/line/crafts/all';
import { CAR } from '@/core/site/products/car/car';
import { weldSpots } from '@/core/site/products/car/joints/spots';
import { BODY } from '@/core/site/products/ride';
import { upTo } from '@/core/site/products/steps';
import { Plant } from '@/core/site/run/plant';
import { GoodsView } from '@/scene/site/goods/view';
import { item, site } from '../../../support/site/made';

const WELD = craftOf(CAR, 'weld');

/** Where there are small marks now. */
function marks(view: GoodsView): THREE.Vector3[] {
  const at = new THREE.Matrix4(), found: THREE.Vector3[] = [];
  view.group.updateMatrixWorld(true);
  view.group.traverse((o) => {
    const all = o as THREE.InstancedMesh;
    if (!all.isInstancedMesh || !all.parent!.visible || all.geometry.boundingSphere!.radius > 0.01) return;
    for (let i = 0; i < all.count; i++) all.getMatrixAt(i, at), found.push(new THREE.Vector3().setFromMatrixPosition(at));
  });
  return found;
}
const pose = (view: GoodsView, plant: Plant) => { view.pose(plant); view.group.traverse((o) => (o as THREE.Mesh).geometry?.computeBoundingSphere()); };

it('shows each spot from when it is made, on the car where that is, until the car is welded all over', () => {
  const plant = new Plant(site(item('bench-1', 2))), view = new GoodsView(), car = plant.make('car', 'bench-1', { x: 0.5, y: 0, z: 0.35, yaw: 0 });
  car.done = upTo(CAR, 'roof');
  pose(view, plant);
  expect(marks(view)).toEqual([]);
  for (const i of [30, 4]) WELD.did(car, i);
  pose(view, plant);
  const [first, second] = marks(view), { p: [x, y, z] } = weldSpots()[30];
  expect([first.x, first.y, first.z]).toEqual([x + 2.5, y, z + 0.35 + BODY].map((v) => expect.closeTo(v, 5)));
  expect(second.distanceTo(first)).toBeGreaterThan(1);
  car.done.push('primed');
  pose(view, plant);
  expect(marks(view), 'under the paint').toEqual([]);
  car.done.pop();
  weldSpots().forEach((_, i) => WELD.did(car, i));
  pose(view, plant);
  // They are a part of the car now.
  expect([marks(view), car.done.includes('welded')]).toEqual([[], true]);
});
