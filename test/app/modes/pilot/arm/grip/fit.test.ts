/** A loose part between the jaws that take it: pushed square and central, held at its own width, and no deeper in a hand than it goes. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fitPart } from '@/app/modes/pilot/arm/grip/fit';
import type { Section } from '@/app/robots/tools/drawn-jaws';
import type { GripControl } from '@/cad/parts/effectors/types';
import type { ToolGeometry } from '@/core/task/types';

const TOOL: ToolGeometry = { approach: [0, 0, 1], side: [1, 0, 0], beyond: 0 };
const jaws = (more: Partial<GripControl> = {}): GripControl => ({ min: 0, max: 0.08, rest: 0.08, takes: 'sides', deep: 0.05, set() {}, ...more });

/** A part 30 x 40 x 20 mm in the tool's frame, askew and off its middle, unless told otherwise. */
function part(geometry: THREE.BufferGeometry = new THREE.BoxGeometry(0.03, 0.04, 0.02), at = [0.004, 0.01, 0.005], turn = 0.2) {
  const mesh = new THREE.Mesh(geometry);
  mesh.position.set(at[0], at[1], at[2]);
  mesh.rotation.z = turn;
  return mesh;
}

const box = (o: THREE.Object3D) => (o.updateMatrixWorld(true), new THREE.Box3().setFromObject(o, true));

describe('a part in the jaws that take it', () => {
  it('lies as it was until they meet it, and square between them after', () => {
    const p = part(), fit = fitPart(p, jaws(), TOOL, 0.08)!;
    expect(fit.gap).toBeCloseTo(0.03, 6);
    fit.pushed(0.08, true);
    expect(p.rotation.z).toBeCloseTo(0.2, 6);
    expect(p.position.x).toBeCloseTo(0.004, 6);
    fit.pushed(fit.gap, true);
    const { min, max } = box(p);
    expect([min.x, max.x]).toEqual([expect.closeTo(-0.015, 6), expect.closeTo(0.015, 6)]);
    // Along the pads and in height it stays where it was taken.
    expect([p.position.y, p.position.z]).toEqual([expect.closeTo(0.01, 6), expect.closeTo(0.005, 6)]);
  });

  it('comes to lie against a jaw that does not move', () => {
    const p = part(), fit = fitPart(p, jaws({ still: -0.02 }), TOOL, 0.08)!;
    fit.pushed(fit.gap, true);
    expect([box(p).min.x, box(p).max.x]).toEqual([expect.closeTo(-0.02, 6), expect.closeTo(0.01, 6)]);
  });

  it('is held by three fingers at its own width', () => {
    const p = part(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 96).rotateX(Math.PI / 2)), fit = fitPart(p, jaws({ takes: 'three' }), TOOL, 0.08)!;
    expect(fit.gap).toBeCloseTo(0.04, 4);
    fit.pushed(fit.gap, true);
    expect(Math.hypot(p.position.x, p.position.y)).toBeLessThan(1e-4);
  });

  it('is drawn into the middle of a hand, square to it, its near end clear of the palm', () => {
    for (const [geometry, deepest] of [[new THREE.BoxGeometry(0.04, 0.04, 0.046), 0.0344], [new THREE.BoxGeometry(0.04, 0.04, 0.2), 0.0344], [new THREE.BoxGeometry(0.07, 0.07, 0.2), 0.05], [new THREE.BoxGeometry(0.04, 0.04, 0.02), 0.015]] as const) {
      const p = part(geometry, [0.05, -0.08, 0.06], 0.3);
      p.rotation.x = 0.25;
      const fit = fitPart(p, jaws(), TOOL, 0.08, true)!;
      fit.pushed(fit.gap, true);
      const { min, max } = box(p), { width, depth } = geometry.parameters;
      expect(max.x - min.x).toBeCloseTo(width, 6);
      expect(max.z - min.z).toBeCloseTo(depth, 6);
      expect([p.position.x, p.position.y]).toEqual([expect.closeTo(0, 6), expect.closeTo(0, 6)]);
      expect(-min.z).toBeCloseTo(deepest, 3);
    }
  });

  it('lies where jaws that swing say they meet it, a round one told by how it narrows', () => {
    const met = { gap: 0.025, middle: 0.003 }, meet = vi.fn((_: Section) => met);
    for (const [geometry, ends] of [[new THREE.BoxGeometry(0.03, 0.04, 0.02), 0.015], [new THREE.CylinderGeometry(0.02, 0.02, 0.05, 96).rotateX(Math.PI / 2), 0.01]] as const) {
      const p = part(geometry), fit = fitPart(p, jaws(), TOOL, 0.08, false, { meet })!, { z, strips } = meet.mock.lastCall![0];
      expect(fit.gap).toBe(met.gap);
      fit.pushed(fit.gap, true);
      expect(p.position.x).toBeCloseTo(met.middle, 6);
      const { min, max } = box(p);
      expect(z).toEqual([expect.closeTo(min.z, 6), expect.closeTo(max.z, 6)]);
      expect([strips[0].y[0], strips.at(-1)!.y[1]]).toEqual([expect.closeTo(min.y, 6), expect.closeTo(max.y, 6)]);
      expect(Math.max(...strips.map((s) => s.half))).toBeCloseTo((max.x - min.x) / 2, 4);
      expect(strips[0].half).toBeCloseTo(ends, 3);
    }
  });

  it('stays as it lies in a tool that does not say how it takes one', () => {
    expect(fitPart(part(), jaws({ takes: undefined }), TOOL, 0.08)).toBeNull();
  });
});
