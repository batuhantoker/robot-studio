/** What stands still is merged into few meshes: nothing of it may be moved, hidden or painted by itself any more. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Field, Kind } from '@/core/site/kind';
import { GROUPS } from '@/core/site/kinds';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { DRAWS } from '@/scene/site/draws';
import { mixed } from '@/scene/site/mixed';
import { PAINT, once } from '@/scene/site/paints';
import { block, drum, merged, moving } from '@/scene/site/shapes';

beforeAll(() => {
  const noop = new Proxy({}, { get: (_, key) => () => (key === 'measureText' ? { width: 20 } : key === 'createLinearGradient' ? { addColorStop() {} } : undefined), set: () => true });
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) };
});

/** As it comes, and with each setting at each of its ends. */
const settings = ({ fields }: Kind): Settings[] => [{}, ...Object.entries<Field>(fields).flatMap(([k, f]): Settings[] => {
  if (f.type === 'number') return [{ [k]: f.min }, { [k]: f.max }];
  return f.type === 'choice' ? f.options.map(([v]) => ({ [k]: v })) : f.type === 'switch' ? [{ [k]: true }, { [k]: false }] : [];
})];

const looks = (o: THREE.Mesh): unknown[] => [o.position.toArray(), o.quaternion.toArray(), o.scale.toArray(), o.visible, [o.material].flat().map((m) => m.uuid)];

describe.each(GROUPS.flatMap((g) => g.kinds))('$id', (kind) => {
  it('leaves what has become a part of something else alone', () => {
    for (const set of settings(kind)) {
      const id = `${kind.id}-1`, plant = new Plant({ id: 's', name: 'Test', items: [{ id, kind: kind.id, at: { x: 0, y: 0, yaw: 0 }, set }] }), gone = new Map<THREE.Mesh, unknown[]>();
      const away = THREE.Object3D.prototype.removeFromParent, spy = vi.spyOn(THREE.Object3D.prototype, 'removeFromParent').mockImplementation(function (this: THREE.Object3D) {
        if ((this as THREE.Mesh).isMesh) gone.set(this as THREE.Mesh, looks(this as THREE.Mesh));
        return away.call(this);
      });
      const drawing = DRAWS[kind.id](plant.turn(id)!.it);
      spy.mockRestore();
      // Whatever is put into a group was taken out of its last one first: only what is in none any more has been merged.
      for (const o of gone.keys()) if (o.parent) gone.delete(o);
      for (let i = 0; i < 40; i++) {
        plant.advance(0.5);
        drawing.pose?.(plant.memory(id), plant.time);
        drawing.seen?.(new THREE.Vector3(30 * Math.cos(i), 30 * Math.sin(i), 2 + (i % 9)));
      }
      for (const [o, was] of gone) expect(looks(o), JSON.stringify(set)).toEqual(was);
    }
  });
});

/** A corner's place, normal, colour and finish. */
function corner({ attributes: a }: THREE.BufferGeometry, i: number): number[][] {
  return ['position', 'normal', 'color', 'finish'].map((k) => Array.from({ length: 3 }, (_, n) => +a[k].getComponent(i, n).toFixed(3)));
}

describe('merged', () => {
  it('keeps the paint of each part in its corners, and one mesh for all of them', () => {
    const g = new THREE.Group(), turned = new THREE.Group(), post = once('test post', () => new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
    g.position.set(5, 0, 0);
    turned.rotation.z = Math.PI / 2;
    block(turned, [2, 1, 1], PAINT.yellow(), 0, 3, 0);
    g.add(turned, moving(block(new THREE.Group(), [1, 1, 1], PAINT.red())));
    drum(g, 0.5, 1, PAINT.steel());
    block(g, [1, 1, 1], post);
    const [stays, textured, one] = merged(g).children.filter((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh[];
    expect([stays.material, textured.material, one.material]).toEqual([PAINT.red(), post, mixed()]);
    const box = new THREE.Box3().setFromBufferAttribute(one.geometry.attributes.position as THREE.BufferAttribute);
    expect([box.min.toArray(), box.max.toArray()].flat().map((v) => +v.toFixed(3))).toEqual([-3.5, -1, 0, 0.5, 1, 1]);
    const { r, g: green, b } = PAINT.yellow().color, [place, normal, color, finish] = corner(one.geometry, 0);
    expect([color, finish]).toEqual([[r, green, b].map((v) => +v.toFixed(3)), [0.5, 0.1, 0]]);
    // The first side of the box looked along x, and the group is turned to the left.
    expect([place[1], normal]).toEqual([1, [0, 1, 0]]);
  });

  it('is done to a part that moves as well, and leaves its place to it', () => {
    const arm = moving(new THREE.Group());
    arm.position.set(1, 2, 3);
    for (const x of [0, 1]) block(arm, [0.5, 0.5, 0.5], [PAINT.red(), PAINT.blue()][x], x);
    const [one, ...more] = merged(arm).children as THREE.Mesh[];
    expect([more, arm.position.toArray()]).toEqual([[], [1, 2, 3]]);
    expect(new THREE.Box3().setFromBufferAttribute(one.geometry.attributes.position as THREE.BufferAttribute).max.x).toBeCloseTo(1.25, 6);
  });

  it('can be merged again, and turns what a mirror has turned round', () => {
    const inner = new THREE.Group(), outer = new THREE.Group();
    block(inner, [1, 1, 1], PAINT.red(), 2);
    inner.scale.x = -1;
    outer.add(merged(inner));
    block(outer, [1, 1, 1], PAINT.blue());
    const [one, ...more] = merged(outer).children.flatMap((o) => ((o as THREE.Mesh).isMesh ? [o as THREE.Mesh] : [])), { index, attributes: { position, normal } } = one.geometry;
    expect(more).toEqual([]);
    const at = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => new THREE.Vector3().fromBufferAttribute(a, index!.getX(i));
    for (let i = 0; i < index!.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => at(position, i + k)), out = b.sub(a).cross(c.sub(a)).normalize();
      expect(out.dot(at(normal, i))).toBeCloseTo(1, 3);
    }
    expect(new Set(Array.from({ length: position.count }, (_, i) => corner(one.geometry, i)[2].join())).size).toBe(2);
  });
});
