import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { Solid } from '@/core/site/kind';
import { Outline } from '@/scene/site/marks/outline';

const box = (l: number, w: number): Solid => ({ part: 'body', shape: 'box', at: { x: 0, y: 0, yaw: 0, z: 0 }, size: [l, w, 1] }) as Solid;
const lines = (o: Outline) => o.group.children as THREE.Mesh[], sides = (m: THREE.Mesh) => (m.geometry as THREE.InstancedBufferGeometry).instanceCount;

it('runs round a thing where it stands, with air between them', () => {
  const o = new Outline('picked');
  o.show({ at: { x: 3, y: 1, yaw: 0 }, solids: [{ ...box(2, 1), at: { x: 3, y: 1, yaw: 0, z: 0 } }] } as never);
  expect([o.group.visible, o.group.position.x, o.group.position.y, sides(lines(o)[0])]).toEqual([true, 3, 1, 4]);
  o.show(null);
  expect(o.group.visible).toBe(false);
});

it('shows through other things on the sides that face whoever looks', () => {
  const o = new Outline('picked'), see = (x: number, y: number) => { o.seen(new THREE.Vector3(x, y, 5)); return lines(o)[1].visible ? sides(lines(o)[1]) : 0; };
  o.show({ at: { x: 0, y: 0, yaw: 0 }, solids: [box(2, 1)] } as never);
  expect([see(10, 0), see(10, 10), see(0, 0)]).toEqual([1, 2, 0]);
});

it('has a ring as far as a robot reaches from its base, wherever the middle of its foot is', () => {
  const o = new Outline('picked'), ring = lines(o)[2], foot = (x: number) => [{ ...box(1, 1), at: { x, y: 2, yaw: 0, z: 0 } }];
  o.show({ at: { x: 1, y: 2, yaw: 0 }, solids: foot(1.25), reach: 1.4 } as never);
  o.group.updateMatrixWorld(true);
  const at = ring.getWorldPosition(new THREE.Vector3());
  expect([ring.visible, at.x, at.y, ring.scale.x]).toEqual([true, 1, 2, 1.4]);
  o.show({ at: { x: 1, y: 2, yaw: 0 }, solids: foot(1) } as never);
  expect(ring.visible).toBe(false);
});

it('is a single thin line for what is only pointed at', () => {
  expect(lines(new Outline('pointed'))).toHaveLength(1);
});
