/** Goods of the built stage in the hands of robots: the thing that is drawn goes along, and comes back to where it is let go. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { GoodId } from '@/core/site/goods';
import { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { SiteView } from '@/scene/site/view';
import { item, site } from '../../../support/site/made';

const paper = new Proxy({}, { get: (_, key) => () => (key === 'measureText' ? { width: 20 } : key === 'createLinearGradient' ? { addColorStop() {} } : undefined), set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => paper }) });

/** The stage lies askew in the scene, as it does when the robot in control stands somewhere on it, and 20 cm down. */
function stage(...items: Item[]) {
  const plant = new Plant(site(...items)), view = new SiteView(), world = new THREE.Group(), hand = new THREE.Group(), scene = new THREE.Group();
  scene.add(world, hand);
  world.add(view.group, view.seeThrough);
  world.rotation.z = 0.7;
  world.position.set(1, -2, 0);
  view.group.position.z = -0.2;
  view.shelf.size = 10;
  const show = () => { view.show(plant.layout); view.pose(plant, 'r2'); scene.updateMatrixWorld(true); };
  show();
  const at = (x: number, y: number, z: number) => view.group.localToWorld(new THREE.Vector3(x, y, z));
  /** Bring the hand, and what it holds, to a spot of the stage, turned by `yaw` and tipped. */
  const bring = (x: number, y: number, z: number, yaw = 0, tip = 0) => { hand.position.copy(at(x, y, z)); hand.rotation.set(tip, 0, yaw + 0.7, 'ZYX'); scene.updateMatrixWorld(true); };
  const put = (what: GoodId, on: string, x: number, y: number, z: number) => { const g = plant.make(what, on, { x, y, z, yaw: 0 }); show(); return g; };
  const grab = (x: number, y: number, z: number) => { bring(x, y, z); const prop = view.shelf.near(hand.getWorldPosition(new THREE.Vector3()), 0.1)!; view.shelf.take(prop, hand); return prop; };
  return { plant, view, hand, show, bring, put, grab, shelf: view.shelf, at };
}

const bench = () => stage(item('bench-1', 2));

describe('what robots meet of the stage', () => {
  it('is asked for in the scene, wherever the stage lies in it', () => {
    const { view, at } = bench(), p = at(2, 0, 1.4);
    expect(view.supportBelow(p.x, p.y, p.z)).toBeCloseTo(0.65, 9);
    expect(view.supportBelow(p.x + 3, p.y, p.z)).toBeCloseTo(-0.2, 9);
    const hit = view.hit(new THREE.Ray(p, new THREE.Vector3(0, 0, -1)))!;
    expect([hit.top, hit.point.z]).toEqual([true, expect.closeTo(0.65, 9)]);
    expect(view.hit(new THREE.Ray(p, new THREE.Vector3(0, 0, 1)))).toBeNull();
  });
});

describe('a good that is taken', () => {
  it('is the thing that was drawn, and rides on the tool with its full turn', () => {
    const { plant, view, hand, put, grab, bring, show } = bench(), good = put('blank', 'bench-1', 0, 0.2, 0.85), prop = grab(2, 0.2, 0.9);
    expect([prop.label, good.by, good.on, prop.object.parent === hand]).toEqual(['Metal block', 'r2', null, true]);
    const was = prop.object.position.clone();
    bring(1, 1, 1.5, 1, 0.8);
    show();
    expect([prop.object.parent === hand, prop.object.position.distanceTo(was)]).toEqual([true, 0]);
    expect(view.shelf.all()).toEqual([]);
    expect(plant.goods.size).toBe(1);
  });

  it('comes to lie on what is under it, upright, turned as it was held', () => {
    const { plant, view, put, grab, bring, show, shelf } = bench(), good = put('blank', 'bench-1', 0, 0.2, 0.85), prop = grab(2, 0.2, 0.9);
    bring(2.2, -0.1, 1.2, 0.5, 0.3);
    expect(shelf.put(prop)).toBe(true);
    show();
    const { x, y, z, yaw } = plant.poseOf(good);
    expect([good.on, good.by, z, prop.object.parent?.parent === view.group]).toEqual(['bench-1', null, 0.85, true]);
    expect([Math.hypot(x - 2.2, y + 0.1) < 0.05, Math.abs(yaw - 0.5) < 1e-6]).toEqual([true, true]);
    expect(prop.object.position.z).toBeCloseTo(0.85, 9);
    expect(shelf.near(prop.object.getWorldPosition(new THREE.Vector3()), 0.01)).toBe(prop);
  });

  it('goes down to the floor beside the bench, and on with a belt', () => {
    const { plant, put, grab, bring, shelf } = stage(item('bench-1', 2), item('belt-1', 0, 0, 0, { length: 3 })), good = put('blank', 'bench-1', 0, 0.2, 0.85), prop = grab(2, 0.2, 0.9);
    bring(4, 0, 0.6);
    shelf.put(prop);
    expect([good.on, good.at.z]).toEqual([null, 0]);
    const again = grab(4, 0, 0.05);
    bring(-0.5, 0, 0.95, 0.6);
    expect([shelf.put(again), good.on]).toEqual([true, 'belt-1']);
    plant.advance(2);
    expect(plant.poseOf(good).x).toBeGreaterThan(0);
  });

  it('is kept where there is no room for it, and goes back when it has to go', () => {
    const { plant, put, grab, bring, shelf } = bench(), other = put('blank', 'bench-1', 0, -0.2, 0.85), good = put('blank', 'bench-1', 0, 0.2, 0.85), prop = grab(2, 0.2, 0.9);
    bring(2.02, -0.2, 0.9);
    expect([shelf.put(prop), good.by, prop.object.parent !== null]).toEqual([false, 'r2', true]);
    expect([shelf.put(prop, true), good.on, plant.poseOf(good).y]).toEqual([true, 'bench-1', expect.closeTo(0.2, 9)]);
    const last = grab(2, 0.2, 0.9);
    plant.make('blank', 'bench-1', { x: 0, y: 0.2, z: 0.85, yaw: 0 });
    bring(2.02, -0.2, 0.9);
    // Someone else lies where it was: nothing hangs in the air, so it is gone.
    expect([shelf.put(last, true), plant.goods.has(good.id), plant.goods.has(other.id)]).toEqual([true, false, true]);
  });

  it('is gone from the tool once the stage starts over', () => {
    const { plant, hand, view, grab, show, shelf } = stage(item('pallet-1', 2, 0, 0, { layers: 1 })), many = plant.goods.size, top = [...plant.goods.values()].find((g) => plant.free(g))!, { x, y, z } = plant.poseOf(top), free = shelf.all().length;
    const prop = grab(x, y, z + 0.2);
    expect(prop.object.parent).toBe(hand);
    plant.restart();
    show();
    expect([hand.children.length, plant.goods.size, view.shelf.all().length]).toEqual([0, many, free]);
    expect([shelf.put(prop), plant.goods.size]).toEqual([true, many]);
  });
});

it('offers what is near the robot in control, and changes no sizes', () => {
  const { shelf, put, at } = bench(), good = put('blank', 'bench-1', 0, 0, 0.85), far = at(2, 0, 0).length();
  shelf.size = (far - 0.45) / 1.2;
  expect(shelf.all().map((p) => p.size)).toEqual([good.size]);
  shelf.suit();
  shelf.size = (far - 0.55) / 1.2;
  expect(shelf.all()).toEqual([]);
});
