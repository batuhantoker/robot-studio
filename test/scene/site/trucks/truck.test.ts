import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { Made } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { HOLDS, LIFTS, TRUCK } from '@/core/site/trucks/body';
import type { TruckMemory } from '@/core/site/trucks/memory';
import { type TruckSet, truck } from '@/core/site/trucks/truck';
import { palletShape } from '@/scene/site/storage/pallet';
import { lightOf } from '@/scene/site/trucks/housing';
import { drawTruck } from '@/scene/site/trucks/truck';

const ITS = made(truck, { set: {} }) as Made<TruckSet>;
const box = (o: THREE.Object3D) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o, true); };

/** The truck as it is with some of its memory changed, and the pallet on it, if that is seen. */
function posed(more: Partial<TruckMemory> = {}) {
  const drawing = drawTruck(ITS), m = { ...truck.runs!.start(ITS), ...more };
  drawing.pose!(m, 0);
  const decks: THREE.Mesh[] = [];
  drawing.group.traverse((o) => { const { geometry, visible } = o as THREE.Mesh; if (visible && [1, 2, 3].some((l) => geometry === palletShape(l))) decks.push(o as THREE.Mesh); });
  return { drawing, m, deck: decks[0] };
}

it('is as large as others take it to be, wherever it drives', () => {
  const { drawing } = posed({ at: { x: 3, y: -2, yaw: Math.PI / 2 } }), { min, max } = box(drawing.group);
  expect([(min.x + max.x) / 2, max.y - min.y].map((v) => Number(v.toFixed(1)))).toEqual([3, TRUCK.long]);
  expect(max.x - min.x).toBeLessThan(TRUCK.wide + 0.1);
  expect(min.z).toBeGreaterThan(-0.005);
});

it('has the pallet on its forks that it has taken, as it lay there, and lifts it', () => {
  expect(posed().deck).toBeUndefined();
  const load = { look: 2, yaw: -Math.PI / 2, goods: {} }, [low, high] = [0, LIFTS].map((lift) => posed({ load, lift }).deck);
  expect([low.geometry === palletShape(2), low.rotation.z, low.position.x]).toEqual([true, -Math.PI / 2, HOLDS]);
  expect(box(high).min.z - box(low).min.z).toBeCloseTo(LIFTS, 6);
  // It rests on them: they are right under its upper boards.
  expect(box(low).min.z).toBeCloseTo(0, 3);
});

it('shows by its light how it gets on', () => {
  const lit = (say: TruckMemory['say']) => { const { drawing } = posed({ say }), all = new Set<THREE.Material>(); drawing.group.traverse((o) => { const { material } = o as THREE.Mesh; if (material) all.add(material as THREE.Material); }); return (['works', 'waits', 'blocked'] as const).filter((s) => all.has(lightOf(s))); };
  for (const state of ['works', 'waits', 'blocked'] as const) expect(lit({ state, text: '' })).toEqual([state]);
});
