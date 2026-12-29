/** The drawing of a sorter: its carriers follow the loop, and its lamps tell which exits are full. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RADIUS, type SorterSet, along, planOf } from '@/core/site/belts/sorter/oval';
import type { SorterMemory } from '@/core/site/belts/sorter/round';
import { LOOP } from '@/core/site/belts/sorter/shape';
import { kindOf, made } from '@/core/site/kinds';
import { Plant } from '@/core/site/run/plant';
import { drawSorter } from '@/scene/site/belts/sorter/loop';
import { canvasStub } from '../../../../support/page/canvas';
import { SORTER, sorted } from '../../../../support/site/stages/sorted';

canvasStub();
const it4 = made(kindOf('sorter')!, { set: { exits: 4, apart: 3, ways: 'two' } }) as Parameters<typeof drawSorter>[0], plan = planOf(it4 as { set: SorterSet });
const instanced = (group: THREE.Object3D, n: number): THREE.InstancedMesh[] => {
  const all: THREE.InstancedMesh[] = [];
  group.traverse((o) => { if (o instanceof THREE.InstancedMesh && o.count === n) all.push(o); });
  return all;
};
const memory = new Plant(sorted({ exits: 4, apart: 3, ways: 'two' }));
memory.advance(1);
const now = (more: Partial<SorterMemory>): SorterMemory => ({ ...(memory.memory(SORTER) as unknown as SorterMemory), ...more });

/** How far a point is beside the middle of the loop. */
const beside = ({ x, y }: THREE.Vector3): number => Math.abs((Math.abs(x) > plan.straight / 2 ? Math.hypot(Math.abs(x) - plan.straight / 2, y) : Math.abs(y)) - RADIUS);

describe('the carriers of a sorter', () => {
  const { group, pose } = drawSorter(it4), [carriers] = instanced(group, plan.count), at = new THREE.Matrix4(), p = new THREE.Vector3();

  it('are where the loop has taken them, one behind the other', () => {
    for (const gone of [0, 0.37, plan.length / 2 - 0.1, plan.length - 0.01]) {
      pose!(now({ gone }), 0);
      const off = Array.from({ length: plan.count }, (_, k) => {
        carriers.getMatrixAt(k, at);
        const spot = along(plan, gone + k * plan.pitch);
        return p.setFromMatrixPosition(at).distanceTo(new THREE.Vector3(spot.x, spot.y, it4.set.height as number));
      });
      expect(Math.max(...off)).toBeLessThan(1e-5);
    }
  });

  it('never stick out of the frame, not in the turns either', () => {
    const corners = carriers.geometry.getAttribute('position');
    let far = 0;
    for (const gone of [0, 0.2, 0.4, 0.6]) {
      pose!(now({ gone }), 0);
      for (let k = 0; k < plan.count; k++) {
        carriers.getMatrixAt(k, at);
        for (let i = 0; i < corners.count; i++) far = Math.max(far, beside(p.fromBufferAttribute(corners, i).applyMatrix4(at)));
      }
    }
    expect(far).toBeLessThan(LOOP.wide / 2);
  });
});

it('lights the lamp of an exit that is full in another color', () => {
  const { group, pose } = drawSorter(it4), lamps = instanced(group, plan.exits.length).find((o) => o.instanceColor)!, color = new THREE.Color();
  const lit = () => plan.exits.map((_, i) => { lamps.getColorAt(i, color); return color.getHexString(); });
  pose!(now({}), 0);
  const [free, ...same] = lit(), { exits } = now({});
  expect(new Set([free, ...same]).size).toBe(1);
  pose!(now({ exits: { ...exits, b2: { ...exits.b2, full: true } } }), 0);
  expect(lit().map((c) => c === free)).toEqual(plan.exits.map(({ id }) => id !== 'b2'));
});
