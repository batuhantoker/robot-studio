/** Open jaws over a loose part: how wide they have to go, how low, and when they have it. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { type Jaws, holds, straddle } from '@/app/controller/pilot/arm/straddle';
import type { GripControl } from '@/cad/parts/effectors/types';
import type { ToolGeometry } from '@/core/task/types';
import type { Prop, PropShelf } from '@/scene/stage/environment';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A block 40 mm wide, 80 mm across and 100 mm high that stands on the floor at x = 0.5. */
function shelf(): PropShelf {
  const object = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.1));
  object.position.set(0.5, 0, 0.05);
  const part: Prop = { object, label: 'Block', size: [0.04, 0.08, 0.1] };
  return { all: () => [part], near: (p, reach) => (new THREE.Box3().setFromObject(object).distanceToPoint(p) <= reach ? part : null) } as Partial<PropShelf> as PropShelf;
}

const jaws = (gap: number, grip: Partial<GripControl> = {}): Jaws => ({
  grip: { min: 0, max: 0.1, rest: 0.08, takes: 'sides', set() {}, ...grip }, gap, frame: new THREE.Group(),
  tool: { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0 } as unknown as ToolGeometry,
});

describe('jaws over a part', () => {
  it('need its width along their own axis, or the wider of both for two pairs of fingers', () => {
    expect(straddle(shelf(), jaws(0.08), V(0.5, 0, 0.12), V(0.5, 0, 0.2))!.needs).toBeCloseTo(0.04, 6);
    expect(straddle(shelf(), jaws(0.08, { takes: 'around' }), V(0.5, 0, 0.12), V(0.5, 0, 0.2))!.needs).toBeCloseTo(0.08, 6);
  });

  it('go down to its foot, or no further than the part fits into them', () => {
    expect(straddle(shelf(), jaws(0.08), V(0.5, 0, 0.12), V(0.5, 0, 0.2))!.lowest).toBeCloseTo(0, 6);
    expect(straddle(shelf(), jaws(0.08, { deep: 0.06 }), V(0.5, 0, 0.12), V(0.5, 0, 0.2))!.lowest).toBeCloseTo(0.04, 6);
  });

  it('move aside by no more than it takes to clear it', () => {
    const s = straddle(shelf(), jaws(0.06), V(0.51, 0, 0.12), V(0.5, 0, 0.2))!;
    // With 60 mm open there are 10 mm to spare on either side.
    expect(s.aside(V(0.505, 0, 0.12)).length()).toBeCloseTo(0, 9);
    expect(s.aside(V(0.525, 0, 0.12)).x).toBeCloseTo(-0.015, 9);
  });

  it('stay with the one they are at when they are pulled away from it', () => {
    expect(straddle(shelf(), jaws(0.08), V(0.9, 0, 0.05), V(0.5, 0, 0.05))).not.toBeNull();
    expect(straddle(shelf(), jaws(0.08), V(0.9, 0, 0.05), V(0.9, 0, 0.05))).toBeNull();
  });
});

describe('whether they have it', () => {
  it('asks for enough of it between them, in the middle, and wide enough jaws', () => {
    const s = straddle(shelf(), jaws(0.08), V(0.5, 0, 0.05), V(0.5, 0, 0.05))!;
    expect(holds(s, V(0.5, 0, 0.05), 0.08)).toBe(true);
    // Only its top 10 mm are past the tips.
    expect(holds(s, V(0.5, 0, 0.09), 0.08)).toBe(false);
    expect(holds(s, V(0.54, 0, 0.05), 0.08)).toBe(false);
    expect(holds(s, V(0.5, 0, 0.05), 0.03)).toBe(false);
  });
});
