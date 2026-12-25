/** Open jaws over a loose part: whether they go round it, and how far the tool gives way to let them. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { holds, straddle } from '@/app/controller/pilot/arm/straddle';
import type { GripControl } from '@/cad/parts/effectors/types';
import type { ToolGeometry } from '@/core/task/types';
import { createShelf } from '@/scene/stage/props';

const TOOL: ToolGeometry = { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0 };

/** Jaws this far open over a block 40 x 60 x 30 mm that stands on the floor at the middle. */
function over(at: [number, number, number], gap = 0.08, more: Partial<GripControl> = {}) {
  const group = new THREE.Group(), shelf = createShelf(group, () => 0), block = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.03));
  block.userData.prop = { label: 'Block', size: [0.04, 0.06, 0.03] };
  block.position.z = 0.015;
  shelf.stock(group.add(block));
  const grip: GripControl = { min: 0, max: 0.08, rest: 0.08, takes: 'sides', deep: 0.02, set() {}, ...more }, tool = new THREE.Vector3(...at);
  const s = straddle(shelf, { grip, gap, tool: TOOL, frame: new THREE.Group() }, tool, tool);
  return s && { ...s, off: s.aside(tool).toArray(), held: holds(s, tool, gap) };
}

describe('open jaws over a loose part', () => {
  it('go down round it as far as they are deep, and take it', () => {
    const s = over([0.005, 0, 0.012])!;
    expect(s.needs).toBeCloseTo(0.04, 6);
    expect(s.lowest).toBeCloseTo(0.01, 6);
    expect(s.off).toEqual([0, 0, 0]);
    expect(s.held).toBe(true);
  });

  it('give way sideways when a jaw stands over it', () => {
    const s = over([0.035, 0, 0.028])!;
    expect(s.off[0]).toBeCloseTo(-0.015, 6);
    expect(s.held).toBe(false);
  });

  it('do not take what is wider than they are open, or only touched by their tips', () => {
    expect(over([0, 0, 0.012], 0.03)!.held).toBe(false);
    expect(over([0, 0, 0.028])!.held).toBe(false);
    expect(over([0.2, 0, 0.012])).toBeNull();
  });

  it('have their middle beside the tool where one of them does not move', () => {
    const s = over([0, 0, 0.012], 0.08, { still: -0.02 })!;
    // From 20 mm left of the tool to 60 mm right of it, with 20 mm to spare each way.
    expect(s.off[0]).toBeCloseTo(0, 6);
    expect(over([0.03, 0, 0.012], 0.08, { still: -0.02 })!.off[0]).toBeCloseTo(-0.03, 6);
  });
});
