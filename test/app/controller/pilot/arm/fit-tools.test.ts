/** A loose part in the tool that takes it: jaws push it square and central, cups draw its top flat against them. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fitPart, ownBox } from '@/app/controller/pilot/arm/fit';
import type { GripControl } from '@/cad/parts/effectors/types';
import type { ToolGeometry } from '@/core/task/types';

const SIZE = [0.04, 0.06, 0.05] as const;
/** Down the world's z with the jaws along x, 0.1 m below the frame the part rides in. */
const TOOL = { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0.1 } as unknown as ToolGeometry;

/** Jaws that note how far each pair was told to open. */
function jaws(takes?: GripControl['takes']) {
  const told: number[][] = [];
  const grip: GripControl = { min: 0.01, max: 0.12, rest: 0.1, takes, set: (gap, across = gap) => void told.push([gap, across]) };
  return { grip, told };
}

/** A block turned by `turn` about the vertical, off the middle, whose origin is at its foot. */
function lying(turn: number, off: [number, number]) {
  const part = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BoxGeometry(...SIZE));
  mesh.position.z = SIZE[2] / 2;
  part.add(mesh);
  part.position.set(off[0], off[1], -0.1 - SIZE[2] / 2);
  part.rotation.z = turn;
  const frame = new THREE.Group();
  frame.add(part);
  frame.updateMatrixWorld(true);
  return { part, box: () => (frame.updateMatrixWorld(true), new THREE.Box3().setFromObject(mesh, true)) };
}

describe('a part between two jaws', () => {
  it('stays as it lies until they meet it, and ends square and in the middle', () => {
    const { part, box } = lying(0.3, [0.008, 0.01]), { grip } = jaws('sides'), fit = fitPart(part, grip, TOOL, 0.1)!;
    expect(fit.gap).toBeCloseTo(SIZE[0], 6);
    const before = box();
    fit.pushed(0.098, true);
    expect(box().min.distanceTo(before.min)).toBeLessThan(1e-9);
    fit.pushed(fit.gap, true);
    const { min, max } = box();
    expect([min.x, max.x]).toEqual([expect.closeTo(-0.02, 6), expect.closeTo(0.02, 6)]);
    // Along the jaws' faces and in height it stays where it was.
    expect((min.y + max.y) / 2).toBeCloseTo(0.01, 6);
    expect((min.z + max.z) / 2).toBeCloseTo(-0.1, 6);
  });

  it('never sticks out past the jaws on their way in', () => {
    const { part, box } = lying(0.3, [0.01, 0]), { grip } = jaws('sides'), fit = fitPart(part, grip, TOOL, 0.1)!;
    for (let gap = 0.1; gap >= fit.gap; gap -= 0.002) {
      fit.pushed(gap, true);
      expect(Math.max(box().max.x, -box().min.x)).toBeLessThanOrEqual(gap / 2 + 0.002);
    }
  });

  it('is left alone once it has been let go', () => {
    const { part, box } = lying(0.3, [0.008, 0]), { grip } = jaws('sides'), fit = fitPart(part, grip, TOOL, 0.1)!, before = box();
    fit.pushed(fit.gap, false);
    expect(box().min.distanceTo(before.min)).toBeLessThan(1e-9);
  });
});

describe('a part among four fingers', () => {
  it('ends in the middle both ways, with each pair stopped at its own width', () => {
    const { part, box } = lying(0, [0.008, -0.006]), { grip, told } = jaws('around'), fit = fitPart(part, grip, TOOL, 0.1)!;
    expect(fit.gap).toBeCloseTo(SIZE[0], 6);
    fit.pushed(fit.gap, true);
    expect(told.at(-1)).toEqual([expect.closeTo(SIZE[0], 6), expect.closeTo(SIZE[1], 6)]);
    const middle = box().getCenter(new THREE.Vector3());
    expect([middle.x, middle.y]).toEqual([expect.closeTo(0, 6), expect.closeTo(0, 6)]);
  });
});

describe('a part under cups', () => {
  it('has its top against them and stays where it was across them', () => {
    const { part, box } = lying(0.3, [0.02, 0.03]), { grip } = jaws('top'), fit = fitPart(part, grip, TOOL, 0.12)!;
    fit.pushed(grip.min, true);
    const { min, max } = box();
    expect(max.z).toBeCloseTo(-0.1, 6);
    expect((min.x + max.x) / 2).toBeCloseTo(0.02, 6);
  });
});

it('leaves a part as it lies in a gripper that says nothing of how it holds', () => {
  expect(fitPart(lying(0, [0, 0]).part, jaws().grip, TOOL, 0.1)).toBeNull();
});

it('measures a part along its own axes, however it lies', () => {
  const { part } = lying(0.7, [0.1, 0]), size = ownBox(part).getSize(new THREE.Vector3());
  SIZE.forEach((v, k) => expect(size.getComponent(k)).toBeCloseTo(v, 6));
});
