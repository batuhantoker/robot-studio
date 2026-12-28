import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { out } from '@/core/site/frames';
import type { Made } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { TOOLS } from '@/core/site/machines/mill/milling';
import { IDLE, type Tended } from '@/core/site/machines/cnc/tended';
import { type MillSet, axesOf, mill, programOf, sizeOf } from '@/core/site/machines/mill';
import { drawMill } from '@/scene/site/machines/mill';
import { canvasStub } from '../../../support/page/canvas';

canvasStub();

const meshes = (root: THREE.Object3D): THREE.Mesh[] => {
  const all: THREE.Mesh[] = [];
  root.traverseVisible((o) => (o as THREE.Mesh).isMesh && all.push(o as THREE.Mesh));
  return all;
};

describe.each(['small', 'large'])('the %s mill, drawn', (size) => {
  const item = made(mill, { set: { size } }) as Made<MillSet>, s = sizeOf(item), { group, seeThrough, pose } = drawMill(item), { lines } = programOf(item);
  const works = (line: number): Tended => ({ ...IDLE, at: 'works', has: 'begun', door: 0, line });

  it('is as large as its solids, with few meshes', () => {
    const drawn = new THREE.Box3().setFromObject(group), solid = new THREE.Box3();
    for (const { at, size: [l, w, h] } of mill.solids(item)) for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const p = out(at, { x: (i * l) / 2, y: (j * w) / 2, yaw: 0 });
      solid.expandByPoint(new THREE.Vector3(p.x, p.y, at.z)).expandByPoint(new THREE.Vector3(p.x, p.y, at.z + h));
    }
    for (const axis of ['x', 'y'] as const) expect([axis, drawn.min[axis] > solid.min[axis] - 0.15, drawn.max[axis] < solid.max[axis] + 0.15]).toEqual([axis, true, true]);
    expect(Math.abs(drawn.min.z)).toBeLessThan(0.001);
    expect([...meshes(group), ...meshes(seeThrough!)].length).toBeLessThanOrEqual(30);
  });

  it('has the tool in the spindle where the program says, and the others in the wheel', () => {
    for (let line = 0; line < lines.length; line += 0.37) {
      const m = works(line), { nose, tool } = axesOf(item, m);
      pose!(m, line);
      const tips = meshes(group).map((o) => o.position).filter((p) => p.x === s.spindle && p.y === s.axis && Math.abs(p.z - nose) < 1e-9);
      // The head itself, and with it the tool it holds.
      expect([line, tips.length]).toEqual([line, tool < 0 ? 1 : 2]);
    }
    expect(TOOLS).toHaveLength(3);
  });

  it('has its tool wheel inside the solid that stands for it, while the door is open', () => {
    pose!(IDLE, 0);
    const [{ at, size: [wide, , high] }] = mill.solids(item).filter((o) => o.part === 'wheel'), p = new THREE.Vector3();
    const round = meshes(group).filter((o) => o.rotation.z !== 0 && Math.hypot(o.position.x - at.x, o.position.y - at.y) < wide / 2);
    // The disc, and the two tools that aren't in the spindle.
    expect(round).toHaveLength(3);
    for (const o of round) {
      const { position } = o.geometry.attributes;
      o.updateMatrixWorld(true);
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
        if (Math.hypot(p.x - at.x, p.y - at.y) > wide / 2 || p.z < at.z || p.z > at.z + high) throw new Error(`sticks out at ${p.toArray().map((v) => v.toFixed(3))}`);
      }
    }
  });

  it('shows chips and coolant only while it cuts', () => {
    const wet = () => seeThrough!.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh && o.visible).length;
    pose!(IDLE, 1);
    expect(wet()).toBe(0);
    const cutting = lines.findIndex((l) => l.how === 'cut');
    pose!(works(cutting + 0.5), 3);
    expect(wet()).toBe(3);
    // In the middle of a tool change.
    pose!(works(lines.findIndex((l) => l.how === 'change') + 0.5), 9);
    expect(wet()).toBe(0);
  });

  it('comes back to where it was after a whole part', () => {
    const at = () => meshes(group).map((o) => [...o.position.toArray(), o.rotation.z]);
    pose!(IDLE, 0);
    const was = at();
    pose!({ ...works(lines.length) }, 7);
    pose!(IDLE, 0);
    expect(at()).toEqual(was);
  });
});
