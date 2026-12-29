import * as THREE from 'three';
import { expect, it } from 'vitest';
import { DOOR, type DockSet, dock } from '@/core/site/building/dock';
import { LORRY } from '@/core/site/building/parts/lorry';
import type { Kind, Made } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import type { Settings } from '@/core/site/types';
import { drawDock } from '@/scene/site/building/dock';
import { drawDoorLeaf } from '@/scene/site/building/dock/door';
import { canvasStub } from '../../../support/page/canvas';

canvasStub();

const its = (set: Settings) => made(dock as unknown as Kind, { set }) as unknown as Made<DockSet>;
const boxOf = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true);

it('has a door that goes up onto its roll, and comes down as it was', () => {
  const { group, lift } = drawDoorLeaf(), was = boxOf(group);
  expect([was.min.z, was.max.y - was.min.y > DOOR.wide]).toEqual([expect.closeTo(0, 3), true]);
  for (const up of [0.4, 1.7, DOOR.high]) {
    lift(up);
    const now = boxOf(group);
    expect([now.min.z, now.max.z]).toEqual([expect.closeTo(up, 5), expect.closeTo(was.max.z, 5)]);
  }
  lift(0);
  expect(boxOf(group)).toEqual(was);
});

it('shows green only while its door is all the way up', () => {
  const drawing = drawDock(its({})), [red, green] = drawing.group.children.slice(-2), lit = (up: number) => { drawing.pose!({ up, wait: 0, met: false }, 0); return [red.visible, green.visible]; };
  expect([0, 1.3, DOOR.high].map(lit)).toEqual([[true, false], [true, false], [false, true]]);
});

it('leaves the way into the lorry free', () => {
  const { group } = drawDock(its({ stands: 'wall' })), ray = new THREE.Raycaster();
  group.children[0].visible = false;
  group.updateMatrixWorld(true);
  const things = group.children.slice(1);
  for (const y of [-0.9, 0, 0.9]) for (const z of [0.1, 1, 2]) {
    ray.set(new THREE.Vector3(-1, y, z), new THREE.Vector3(1, 0, 0));
    // The first thing in the way is the front of its box.
    expect(ray.intersectObjects(things)[0].point.x).toBeCloseTo(LORRY.off + LORRY.long - LORRY.thick, 2);
  }
});
