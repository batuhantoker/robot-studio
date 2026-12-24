/** Wide tools over loose parts: what their cups touch, and what all of the tool comes down on. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { holdable, touched, wideUnder } from '@/app/controller/pilot/arm/cups';
import type { ArmTool } from '@/app/controller/pilot/arm/tool';
import type { GripControl } from '@/cad/parts/effectors/types';
import type { Vec3 } from '@/core/math/linear/vec';
import type { EffectorKind } from '@/core/robot/schema/types';
import type { Prop } from '@/scene/stage/environment';
import type { Viewport } from '@/scene/viewport/viewport';

/** Cups in the corners of a frame 200 by 100 mm, each 20 mm round its middle. */
const CUPS: [number, number, number][] = [[-0.08, -0.03, 0.02], [0.08, -0.03, 0.02], [0.08, 0.03, 0.02], [-0.08, 0.03, 0.02]];
const TOP: Partial<GripControl> = { takes: 'top', cups: CUPS };

/** A tool that points straight down with its tip at `p`. */
const tool = (kind: EffectorKind, p: Vec3, grip: Partial<GripControl> | null = TOP, run?: { foot: number }) => ({
  rig: { kind, grip, run, tool: { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0 } },
  at: () => ({ p, R: [1, 0, 0, 0, 1, 0, 0, 0, 1] }), toWorld: (v: Vec3) => new THREE.Vector3(...v),
}) as unknown as ArmTool;

/** A box that stands on the height `z`. */
function box(label: string, size: Vec3, at: Vec3, steel = false): Prop {
  const object = new THREE.Mesh(new THREE.BoxGeometry(...size));
  object.position.set(at[0], at[1], at[2] + size[2] / 2);
  object.updateMatrixWorld(true);
  return { object, label, size, steel };
}

/** A table 0.4 m high that ends at x = 0.5, with these parts about. */
const stage = (...parts: Prop[]) => ({ props: () => ({ all: () => parts }), supportBelow: (x: number) => (x < 0.5 ? 0.4 : 0) }) as unknown as Pick<Viewport, 'props' | 'supportBelow'>;

describe('the part cups take', () => {
  const big = box('Carton', [0.3, 0.2, 0.1], [0, 0, 0]), small = box('Tin', [0.04, 0.04, 0.1], [0.3, 0, 0]);

  it('is the one most of them touch', () => {
    expect(touched([small, big], tool('vacuum_pad', [0.05, 0, 0.105]), [])).toBe(big);
    // Moved over, only one side of the pad is on it: still better than none.
    expect(touched([small, big], tool('vacuum_pad', [0.2, 0, 0.105]), [])).toBe(big);
  });

  it('is none that is out of their reach', () => {
    expect(touched([big], tool('vacuum_pad', [0, 0, 0.13]), [])).toBeNull();
  });

  it('is only ever steel for a magnet', () => {
    const plate = box('Plate', [0.3, 0.2, 0.02], [0, 0, 0], true);
    expect(touched([big], tool('magnet', [0, 0, 0.105]), [])).toBeNull();
    expect(touched([big, plate], tool('magnet', [0, 0, 0.025]), [])).toBe(plate);
    expect(holdable([big, plate], tool('vacuum_pad', [0, 0, 0]))).toHaveLength(2);
  });
});

describe('what a wide tool comes down on', () => {
  const over = (t: ArmTool, goal: Vec3, parts: Prop[] = [], carried: Prop | null = null) => wideUnder(stage(...parts), t, goal, [], carried);

  it('is the table for as long as any of it is over that', () => {
    expect(over(tool('vacuum_pad', [0.55, 0, 0.6]), [0.55, 0, 0.5])).toBeCloseTo(0.4, 9);
    expect(over(tool('vacuum_pad', [0.7, 0, 0.6]), [0.7, 0, 0.5])).toBeCloseTo(0, 9);
  });

  it('is a part one of its cups is over, not one that stands between them', () => {
    const under = box('Tin', [0.04, 0.04, 0.05], [0.28, 0, 0.4]), between = box('Tin', [0.04, 0.02, 0.05], [0.2, 0, 0.4]);
    expect(over(tool('vacuum_pad', [0.2, 0, 0.6]), [0.2, 0, 0.5], [under])).toBeCloseTo(0.45, 9);
    expect(over(tool('vacuum_pad', [0.2, 0, 0.6]), [0.2, 0, 0.5], [between])).toBeCloseTo(0.4, 9);
  });

  it('is found under the edge of a sander, and under the part that is carried', () => {
    expect(over(tool('sander', [0.55, 0, 0.6], null, { foot: 0.06 }), [0.55, 0, 0.5])).toBeCloseTo(0.4, 9);
    expect(over(tool('sander', [0.57, 0, 0.6], null, { foot: 0.06 }), [0.57, 0, 0.5])).toBeCloseTo(0, 9);
    const held = box('Carton', [0.3, 0.2, 0.1], [0.6, 0, 0.45]);
    expect(over(tool('carton_clamp', [0.6, 0, 0.5], { takes: 'sides' }), [0.6, 0, 0.45], [], held)).toBeCloseTo(0.4, 9);
  });

  it('is nothing to a tool that is no wider than its tip', () => {
    expect(over(tool('welding_torch' as EffectorKind, [0.2, 0, 0.6], null), [0.2, 0, 0.5])).toBe(-Infinity);
  });
});
