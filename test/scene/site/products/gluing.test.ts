/** The glue on a pane that a robot leads past a nozzle is drawn on that, from where it begins to where the nozzle is now. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { lays } from '@/core/site/line/crafts/glue';
import { glueLines } from '@/core/site/products/car/joints/glue';
import { PANELS } from '@/core/site/products/car/panels';
import { Plant } from '@/core/site/run/plant';
import { GoodsView } from '@/scene/site/goods/view';
import { item, site } from '../../../support/site/made';

/** Which of its glue is seen on each pane now: how many steps of it, and the corners of these on the stage. */
function beads(view: GoodsView): { steps: number; corners: THREE.Vector3[] }[] {
  view.group.updateMatrixWorld(true);
  const found: { steps: number; corners: THREE.Vector3[] }[] = [];
  view.group.traverse((o) => {
    const { isMesh, geometry, matrixWorld } = o as THREE.Mesh, { count } = geometry?.drawRange ?? {};
    if (!isMesh || !o.visible || !Number.isFinite(count)) return;
    const { index, attributes: { position } } = geometry;
    found.push({ steps: count! / 12, corners: Array.from({ length: count! }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, index!.getX(i)).applyMatrix4(matrixWorld)) });
  });
  return found;
}

it('grows along the edge of the pane, wherever that is, and is a part of it once it is all on', () => {
  const plant = new Plant(site(item('bench-1', 2))), view = new GoodsView(), at = { x: 0.2, y: 0.1, z: 1, yaw: 0.5, tilt: 0.3 }, pane = plant.make('car/windscreen', 'bench-1', at), dabs = glueLines().windscreen;
  view.pose(plant);
  expect(beads(view)).toEqual([]);
  lays(pane, 0.25);
  view.pose(plant);
  const [{ steps, corners }, ...more] = beads(view), frame = view.of(pane)!, { at: own } = PANELS.windscreen;
  frame.updateMatrixWorld(true);
  const place = (i: number) => new THREE.Vector3(...dabs[i].p.map((v, k) => v - own[k])).applyMatrix4(frame.matrixWorld), far = (i: number) => Math.min(...corners.map((c) => c.distanceTo(place(i))));
  expect([steps, more]).toEqual([dabs.length / 4, []]);
  for (const i of [0, 10, steps - 1]) expect(far(i)).toBeLessThan(0.01);
  for (const i of [steps + 3, dabs.length / 2, dabs.length - 3]) expect(far(i)).toBeGreaterThan(0.05);
  lays(pane, 1);
  view.pose(plant);
  expect(beads(view)).toEqual([]);
});

it('is on each of several panes as far as that has got, and gone with them', () => {
  const plant = new Plant(site(item('bench-1', 2))), view = new GoodsView(), panes = [0.2, 0.6].map((share, i) => { const pane = plant.make('car/window-rear', 'bench-1', { x: i, y: 0, z: 1, yaw: 0 }); lays(pane, share); return pane; });
  view.pose(plant);
  expect(beads(view).map((b) => b.steps)).toEqual([18, 54]);
  plant.drop(panes[0]);
  view.pose(plant);
  expect(beads(view).map((b) => b.steps)).toEqual([54]);
});
