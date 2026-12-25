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

it('is a single thin line for what is only pointed at', () => {
  expect(lines(new Outline('pointed'))).toHaveLength(1);
});
