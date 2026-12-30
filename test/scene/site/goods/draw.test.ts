import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { LARGEST, LEAST, isRound } from '@/core/site/loose/make';
import { GOODS, type LooseId } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import { drawGood } from '@/scene/site/goods/draw';
import { GoodsView } from '@/scene/site/goods/view';
import { item, ownGood, site } from '../../../support/site/made';

const DONE = [[], ['begun'], ['sealed'], ['pressed'], ['milled'], ['turned'], ['checked'], ['sealed', 'rejected']];

const KINDS = Object.keys(GOODS) as LooseId[];
const meshes = (root: THREE.Object3D) => { const all: THREE.Mesh[] = []; root.traverse((o) => (o as THREE.Mesh).isMesh && all.push(o as THREE.Mesh)); return all; };
const boxOf = (o: THREE.Object3D) => { const { min, max } = new THREE.Box3().setFromObject(o, true); return { min, max, across: max.clone().sub(min) }; };

/** How far it is drawn outside of its size, wherever that is more than what is stuck on it. */
function outside(what: string, [l, w, h]: Readonly<Vec3>, done: readonly string[], to = 'B'): number[] {
  const { min, max } = boxOf(drawGood({ what, done: [...done], to }));
  return [-l / 2 - min.x, -w / 2 - min.y, -min.z, max.x - l / 2, max.y - w / 2, max.z - h].filter((o) => o > 0.0015);
}

it.each(KINDS)('draws a %s inside its own size whatever was done to it, so that others can lie on it', (what) => {
  for (const done of DONE) expect([done, outside(what, GOODS[what].size, done)]).toEqual([done, []]);
});

describe('a good of a stage’s own', () => {
  const round = (like: LooseId, [l, w, h]: Readonly<Vec3>): Vec3 => (isRound(like) ? [w, w, h] : [l, w, h]);

  it.each(KINDS)('is drawn as large as it is, the smallest and the largest and flat or narrow ones, where it is like a %s', (like) => {
    for (const any of [LEAST, LARGEST, [0.6, 0.4, 0.02], [0.6, 0.03, 0.03], [0.05, 0.4, 0.3], [0.03, 0.03, 0.3]] as Vec3[]) for (const color of [undefined, '#d9822b']) {
      const size = round(like, any), what = ownGood({ like, name: 'Own', size, ...(color && { color }) });
      for (const done of [[], ['sealed']]) {
        const { across } = boxOf(drawGood({ what, done, to: 'M' }));
        expect([size, outside(what, size, done, 'M')]).toEqual([size, []]);
        expect(across.toArray().map((v, k) => v > size[k] - 0.002), `${size}`).toEqual([true, true, true]);
      }
    }
  });

  it.each(KINDS)('has the color that it is given, where it is like a %s, and shares its material with others', (like) => {
    const drawn = ['#d9822b', '#2e9e5b'].map((color) => drawGood({ what: ownGood({ like, name: 'Own', color }), done: [], to: 'A' })), [one, other] = drawn.map((g) => meshes(g)[0]);
    const has = ({ geometry }: THREE.Mesh, color: string) => { const is = new THREE.Color(color), at = geometry.attributes.color; return Array.from({ length: at.count }, (_, i) => Math.hypot(at.getX(i) - is.r, at.getY(i) - is.g, at.getZ(i) - is.b)).some((off) => off < 0.01); };
    expect([drawn.map((g) => meshes(g).length), has(one, '#d9822b'), has(one, '#2e9e5b'), has(other, '#2e9e5b')]).toEqual([[1, 1], true, false, true]);
    expect(one.material).toBe(other.material);
  });

  it('is drawn once, and goes with the stage that had it', () => {
    const what = ownGood({ like: 'tote', name: 'Bin', size: [0.3, 0.2, 0.15] }), shape = (of: string) => meshes(drawGood({ what: of, done: [] }))[0].geometry, [bins, totes] = [what, 'tote'].map(shape), gone = [vi.fn(), vi.fn()];
    [bins, totes].forEach((g, i) => g.addEventListener('dispose', gone[i]));
    const plant = new Plant({ ...site(item('pallet-1', 0, 0, 0, { load: what, layers: 1 })), goods: { [what]: { like: 'tote', name: 'Bin', size: [0.3, 0.2, 0.15] } } }), view = new GoodsView();
    view.pose(plant);
    expect([shape(what), shape('tote'), gone[0].mock.calls.length]).toEqual([bins, totes, 0]);
    plant.refit(site(item('pallet-1')));
    view.pose(plant);
    expect([gone.map((fn) => fn.mock.calls.length), shape(what) === bins]).toEqual([[1, 0], false]);
  });
});
