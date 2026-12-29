/** The objects of a task, drawn: each as large as the plan says, standing on its foot, under its own colours. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { TaskObjectKind } from '@/core/task/types';
import { TaskProp } from '@/scene/task/prop';

// A carton's print is painted on a canvas; node has none, and nothing here draws it.
beforeAll(() => {
  const noop = new Proxy({}, { get: () => () => undefined, set: () => true });
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) };
});

const KINDS: TaskObjectKind[] = ['block', 'can', 'carton', 'plate', 'tomato', 'pumpkin', 'wheel'];

describe('an object to pick up', () => {
  it('fills the size it is planned with, and no more', () => {
    for (const kind of KINDS) {
      const size: [number, number, number] = kind === 'plate' ? [0.12, 0.09, 0.014] : kind === 'carton' ? [0.14, 0.11, 0.09] : kind === 'wheel' ? [0.62, 0.62, 0.2] : [0.08, 0.08, 0.066];
      const prop = new TaskProp();
      prop.set({ kind, label: kind, size, hold: 0.08, open: 0.1, graspZ: 0.02 });
      const drawn = new THREE.Box3().setFromObject(prop.group, true).getSize(new THREE.Vector3());
      size.forEach((v, k) => {
        // A stalk stands out of the top.
        const over = k === 2 && (kind === 'tomato' || kind === 'pumpkin') ? 1.2 : 1.03;
        expect(drawn.getComponent(k), `${kind} ${'xyz'[k]}`).toBeLessThan(v * over + 0.0005);
        expect(drawn.getComponent(k), `${kind} ${'xyz'[k]}`).toBeGreaterThan(v * 0.9);
      });
    }
  });

  it('is gone when the task has none', () => {
    const prop = new TaskProp();
    prop.set({ kind: 'tomato', label: 'Tomato', size: [0.08, 0.08, 0.066], hold: 0.07, open: 0.1, graspZ: 0.01 });
    expect(prop.group.children.length).toBeGreaterThan(0);
    prop.set(null);
    expect(prop.group.children).toHaveLength(0);
  });
});
