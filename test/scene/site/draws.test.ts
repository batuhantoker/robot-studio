/** What holds for every drawing of an item, whoever drew it. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { out } from '@/core/site/frames';
import type { Field, Kind } from '@/core/site/kind';
import { GROUPS, made } from '@/core/site/kinds';
import { Plant } from '@/core/site/run/plant';
import type { Setting } from '@/core/site/types';
import { DRAWS } from '@/scene/site/draws';
import { release } from '@/scene/site/shapes';

beforeAll(() => {
  const noop = new Proxy({}, { get: (_, key) => () => (key === 'measureText' ? { width: 20 } : key === 'createLinearGradient' ? { addColorStop() {} } : undefined), set: () => true });
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) };
});

const KINDS = GROUPS.flatMap((g) => g.kinds);

const ends = (fields: Record<string, Field>, end: 'min' | 'max'): Record<string, Setting> =>
  Object.fromEntries(Object.entries(fields).flatMap(([k, f]) => (f.type === 'number' ? [[k, f[end]]] : [])));

/** The box round its solids, in its own frame. */
function taken(kind: Kind, set: Record<string, Setting>): THREE.Box3 {
  const box = new THREE.Box3();
  for (const { at, size: [l, w, h] } of kind.solids(made(kind, { set }))) {
    for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const p = out(at, { x: (i * l) / 2, y: (j * w) / 2, yaw: 0 });
      for (const z of [at.z, at.z + h]) box.expandByPoint(new THREE.Vector3(p.x, p.y, z));
    }
  }
  return box;
}

it('has a drawing for every kind, and for nothing else', () => {
  expect(Object.keys(DRAWS).sort()).toEqual(KINDS.map((k) => k.id).sort());
});

describe.each(KINDS)('$id is drawn', (kind) => {
  it('as large as it is, on the floor, at every size', () => {
    for (const set of [{}, ends(kind.fields, 'min'), ends(kind.fields, 'max')]) {
      const { group, seeThrough } = DRAWS[kind.id](made(kind, { set })), drawn = new THREE.Box3().setFromObject(group), solid = taken(kind, set);
      if (seeThrough) drawn.union(new THREE.Box3().setFromObject(seeThrough));
      expect(drawn.min.z).toBeGreaterThan(-0.005);
      // Lamps and handles stick out a little; whatever sticks out further would be walked through.
      if (!solid.isEmpty()) for (const axis of ['x', 'y'] as const) {
        expect([axis, drawn.min[axis] > solid.min[axis] - 0.15, drawn.max[axis] < solid.max[axis] + 0.15]).toEqual([axis, true, true]);
        expect([axis, drawn.max[axis] - drawn.min[axis] > 0.8 * (solid.max[axis] - solid.min[axis])]).toEqual([axis, true]);
      }
      release(group);
    }
  });

  it('as it is at any moment, with few enough meshes', () => {
    const plant = new Plant({ id: 's', name: 'Test', items: [{ id: `${kind.id}-1`, kind: kind.id, at: { x: 0, y: 0, yaw: 0 }, set: {} }] });
    const drawing = DRAWS[kind.id](plant.turn(`${kind.id}-1`)!.it);
    for (let i = 0; i < 40; i++) {
      plant.advance(0.5);
      drawing.pose?.(plant.memory(`${kind.id}-1`), plant.time);
      drawing.seen?.(new THREE.Vector3(3 * Math.cos(i), 3 * Math.sin(i), 2));
    }
    let meshes = 0;
    for (const root of [drawing.group, drawing.seeThrough]) root?.traverse((o) => {
      meshes += Number((o as THREE.Mesh).isMesh === true);
      expect(o.matrix.elements.every(Number.isFinite) && o.position.toArray().every(Number.isFinite)).toBe(true);
    });
    expect(meshes).toBeLessThanOrEqual(kind.group === 'building' ? 60 : 30);
  });
});
