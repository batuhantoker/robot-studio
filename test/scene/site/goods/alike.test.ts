/** Goods that look alike are drawn in one go, each where it is; what a hand has draws itself. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { GoodsView } from '@/scene/site/goods/view';
import { item, site } from '../../../support/site/made';

const paper = new Proxy({}, { get: (_, key) => () => (key === 'measureText' ? { width: 20 } : key === 'createLinearGradient' ? { addColorStop() {} } : undefined), set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => paper }) });

/** Where goods are drawn, those that draw themselves apart. */
function drawn(view: GoodsView, hand?: THREE.Object3D) {
  const among: number[][] = [], alone: number[][] = [], at = new THREE.Matrix4(), p = new THREE.Vector3();
  const shown = (o: THREE.Object3D): boolean => o.visible && (!o.parent || shown(o.parent));
  for (const root of [view.group, ...(hand ? [hand] : [])]) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const all = o as THREE.InstancedMesh;
      if (!all.isMesh || !shown(all)) return;
      if (!all.isInstancedMesh) return void alone.push(p.setFromMatrixPosition(all.matrixWorld).toArray());
      for (let i = 0; i < all.count; i++) all.getMatrixAt(i, at), among.push(p.setFromMatrixPosition(at).toArray());
    });
  }
  const tidy = (list: number[][]) => list.map((v) => v.map((x) => +x.toFixed(3))).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  return { among: tidy(among), alone: tidy(alone) };
}

const bench = () => {
  const plant = new Plant(site(item('bench-1', 2))), view = new GoodsView();
  const put = (x: number) => plant.make('blank', 'bench-1', { x, y: 0, z: 0.85, yaw: 0 });
  return { plant, view, put };
};

describe('goods that look alike', () => {
  it('share one draw, each where it is, and follow whoever moves', () => {
    const { plant, view, put } = bench(), goods = [-0.4, 0, 0.4].map(put);
    view.pose(plant);
    expect(drawn(view)).toEqual({ among: [[1.6, 0, 0.85], [2, 0, 0.85], [2.4, 0, 0.85]], alone: [] });
    goods[1].at = { ...goods[1].at, y: 0.2 };
    plant.drop(goods[0]);
    view.pose(plant);
    expect(drawn(view)).toEqual({ among: [[2, 0.2, 0.85], [2.4, 0, 0.85]], alone: [] });
    goods[2].done = ['milled'];
    view.pose(plant);
    expect(view.group.children.filter((o) => o instanceof THREE.Group && o.children[0] instanceof THREE.InstancedMesh && o.visible)).toHaveLength(2);
    expect(drawn(view).among).toEqual([[2, 0.2, 0.85], [2.4, 0, 0.85]]);
  });

  it('draw themselves in a hand, once, and are among the others again when they are back', () => {
    const { plant, view, put } = bench(), hand = new THREE.Group(), [good] = [-0.4, 0].map(put);
    hand.position.set(5, 0, 1);
    view.pose(plant);
    const object = view.of(good)!;
    plant.take(good, null, 'main');
    view.lift(object, hand);
    hand.position.x = 6;
    view.pose(plant);
    expect(drawn(view, hand)).toEqual({ among: [[2, 0, 0.85]], alone: [[2.6, 0, 0.85]] });
    plant.put(good, 'bench-1', { x: 2.3, y: 0, z: 0.85, yaw: 0 });
    view.lay(object, plant.poseOf(good));
    view.pose(plant);
    expect(drawn(view, hand)).toEqual({ among: [[2, 0, 0.85], [2.3, 0, 0.85]], alone: [] });
  });

  it('leave out what someone hides', () => {
    const { plant, view, put } = bench(), good = put(0);
    view.pose(plant);
    view.of(good)!.visible = false;
    view.pose(plant);
    expect(drawn(view)).toEqual({ among: [], alone: [] });
  });

  it('have room for as many as come, and are only sent on when they have moved', () => {
    const { plant, view } = bench(), n = 150;
    for (let i = 0; i < n; i++) plant.make('blank', 'bench-1', { x: 0, y: 0, z: 0.85 + i, yaw: 0 });
    view.pose(plant);
    expect(drawn(view).among.map(([, , z]) => z)).toEqual(Array.from({ length: n }, (_, i) => +(0.85 + i).toFixed(3)));
    let all!: THREE.InstancedMesh;
    view.group.traverse((o) => void (o instanceof THREE.InstancedMesh && (all = o)));
    const { version } = all.instanceMatrix;
    view.pose(plant);
    expect(all.instanceMatrix.version).toBe(version);
  });
});
