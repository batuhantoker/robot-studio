import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { layout } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { Ghost } from '@/scene/site/marks/ghost';
import { canvasStub } from '../../../support/page/canvas';
import { item, site } from '../../../support/site/made';

canvasStub();

const of = (...items: Item[]) => [...layout(site(...items)).items.values()];
const paints = (o: THREE.Object3D) => { const all: THREE.Material[] = []; o.traverse((c) => { const m = (c as THREE.Mesh).material; if (m) all.push(...[m].flat()); }); return all; };

it('draws things pale, without a shadow, and keeps the drawing while they only move', () => {
  const ghost = new Ghost();
  ghost.show(of(item('belt-1', 0, 0)));
  const [first] = ghost.group.children, all = paints(ghost.group);
  expect(all.length).toBeGreaterThan(0);
  expect(all.every((m) => m.transparent && m.opacity <= 0.4 && !m.depthWrite)).toBe(true);
  first.traverse((o) => expect(o.castShadow).toBe(false));
  ghost.show(of(item('belt-1', 2, 1, 0.5)));
  expect([ghost.group.children[0] === first, first.position.x, first.rotation.z]).toEqual([true, 2, 0.5]);
});

it('leaves the paints of the stage as they are, and nothing behind', () => {
  const ghost = new Ghost(), gone = vi.fn();
  ghost.show(of(item('bench-1'), item('belt-1', 0, 3)));
  for (const m of paints(ghost.group)) m.addEventListener('dispose', gone);
  ghost.show([]);
  expect(ghost.group.children).toHaveLength(0);
  expect(gone).toHaveBeenCalled();
});
