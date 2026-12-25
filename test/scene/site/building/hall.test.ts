import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type HallSet, rise, wallsOf } from '@/core/site/building/parts/shell';
import { type Part, cutFor } from '@/core/site/building/parts/sight';
import { into } from '@/core/site/frames';
import { kindOf, made } from '@/core/site/kinds';
import { layout } from '@/core/site/layout';
import type { Settings } from '@/core/site/types';
import { DRAWS } from '@/scene/site/draws';
import type { Drawing } from '@/scene/site/drawing';
import { item, site } from '../../../support/site/made';

const pen = new Proxy({}, { get: (_t, key) => () => (key === 'measureText' ? { width: 10 } : key === 'createLinearGradient' ? { addColorStop() {} } : undefined), set: () => true });
beforeAll(() => vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) }));
afterAll(() => vi.unstubAllGlobals());

const TYPES = ['workshop', 'warehouse', 'hangar'], SIZES = [[12, 8, 4.5], [60, 30, 9]] as const;
const drawn = (kind: string, set: Settings) => { const it = made(kindOf(kind)!, { set }), drawing = DRAWS[kind](it); return { drawing, set: it.set as HallSet }; };

/** Everything of it that is shown now. */
function shown({ group, seeThrough }: Pick<Drawing, 'group' | 'seeThrough'>): THREE.Mesh[] {
  const all: THREE.Mesh[] = [];
  for (const root of [group, seeThrough]) {
    root?.updateMatrixWorld(true);
    root?.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) all.push(o as THREE.Mesh); });
  }
  return all;
}
/** How far a look goes from one place towards another before it meets something. */
function clear(meshes: THREE.Mesh[], from: THREE.Vector3, to: THREE.Vector3): number {
  const ray = new THREE.Raycaster(from, to.clone().sub(from).normalize());
  for (const m of meshes) (m.material as THREE.Material).side = THREE.DoubleSide;
  return ray.intersectObjects(meshes, false)[0]?.distance ?? Infinity;
}

describe.each(TYPES)('a %s', (type) => {
  it('never stands between its floor and a camera outside, wherever that is', () => {
    for (const [length, width, height] of SIZES) {
      const { drawing } = drawn('hall', { type, length, width, height }), middle = new THREE.Vector3(0, 0, 0.02);
      for (const up of [0.06, 0.4, 0.9, 1.5]) for (let i = 0; i < 12; i++) {
        const a = (2 * Math.PI * (i + 0.3)) / 12, eye = new THREE.Vector3(Math.cos(a) * Math.cos(up), Math.sin(a) * Math.cos(up), Math.sin(up)).multiplyScalar(1.4 * length + 12);
        drawing.seen!(eye);
        expect([length, up, i, clear(shown(drawing), eye, middle) >= eye.distanceTo(middle) - 0.1]).toEqual([length, up, i, true]);
      }
    }
  });

  it('is shut all round and above for someone who stands in it', () => {
    for (const [length, width, height] of SIZES) {
      const { drawing, set } = drawn('hall', { type, length, width, height });
      for (const [x, y] of [[0, 0], [length / 2 - 1, 1 - width / 2]]) {
        const eye = new THREE.Vector3(x, y, 1.65);
        drawing.seen!(eye);
        const all = shown(drawing);
        for (let i = 0; i < 16; i++) {
          const a = (2 * Math.PI * (i + 0.37)) / 16, look = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), hit = eye.clone().addScaledVector(look, clear(all, eye, eye.clone().add(look)));
          expect([length, x, i, Math.abs(hit.x) < length / 2 + 1.2 && Math.abs(hit.y) < width / 2 + 0.6]).toEqual([length, x, i, true]);
        }
        expect(clear(all, eye, eye.clone().setZ(99))).toBeLessThan(set.height + rise(set, y) + 0.8 - 1.65);
      }
    }
  });

  it('costs no more to draw when it is large, and casts no shadow', () => {
    for (const [length, width, height] of [...SIZES, [80, 40, 12]]) {
      const { drawing } = drawn('hall', { type, length, width, height }), all = shown(drawing);
      expect([length, all.length <= 60, all.some((m) => m.castShadow)]).toEqual([length, true, false]);
    }
  });
});

it('is a flat wall to ambient occlusion, open where a gate is, and nothing where one looks along it', () => {
  const items = [item('hall-1', 0, 0, 0, { length: 60, width: 30 }), item('gate-1', 6, 15, Math.PI / 2, { stands: 'wall' })];
  const { group, seen } = DRAWS.hall(layout(site(...items)).items.get('hall-1')!.it);
  const meets = (eye: THREE.Vector3, x: number) => {
    seen!(eye);
    return clear(shown({ group }), eye, new THREE.Vector3(x, 15.1, 1)) < Infinity;
  };
  const middle = new THREE.Vector3(0, 0, 1.65), near = new THREE.Vector3(0, 14, 1.65);
  expect([meets(middle, 0), meets(middle, 20), meets(middle, 6), meets(near, 0.5), meets(near, 20)]).toEqual([true, true, false, true, false]);
});

it('draws the flat walls after those that are seen, which lie in the same plane', () => {
  for (const type of ['workshop', 'warehouse', 'hangar']) {
    const { group, seeThrough } = drawn('hall', { type }).drawing, orders = (o: THREE.Group) => shown({ group: o }).map((m) => m.renderOrder);
    expect([type, Math.min(...orders(group)) > Math.max(...orders(seeThrough as THREE.Group))]).toEqual([type, true]);
  }
});

it('takes a gate away together with the wall it stands in', () => {
  const { drawing, set } = drawn('hall', {}), gates = wallsOf(set).map((wall) => ({ wall, gate: drawn('gate', { stands: 'wall' }).drawing }));
  let cut: ReadonlySet<Part> = new Set();
  for (let i = 0; i < 100; i++) {
    const eye = new THREE.Vector3(26 * Math.cos(i / 13), 16 * Math.sin(i / 13), 1 + 9 * Math.abs(Math.sin(i / 5)));
    cut = cutFor(set, [eye.x, eye.y, eye.z], cut);
    drawing.seen!(eye);
    for (const { wall, gate } of gates) {
      const p = into(wall.at, { x: eye.x, y: eye.y, yaw: 0 });
      gate.seen!(new THREE.Vector3(p.x, p.y, eye.z));
      expect([i, wall.side, shown(gate).length > 1]).toEqual([i, wall.side, !cut.has(wall.side)]);
    }
  }
});
