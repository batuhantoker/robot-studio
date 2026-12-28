import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Made } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { IDLE, type Tended } from '@/core/site/machines/cnc/tended';
import { type LatheSet, axesOf, lathe, programOf } from '@/core/site/machines/lathe';
import { LATHE, onSlope } from '@/core/site/machines/lathe/size';
import { DRILL } from '@/core/site/machines/lathe/turning';
import { drawLathe } from '@/scene/site/machines/lathe';
import { ROOM } from '@/scene/site/machines/lathe/inside';
import { leftAt } from '@/scene/site/machines/lathe/stock';
import { canvasStub } from '../../../support/page/canvas';

canvasStub();

const meshes = (root: THREE.Object3D): THREE.Mesh[] => {
  const all: THREE.Mesh[] = [];
  root.traverseVisible((o) => (o as THREE.Mesh).isMesh && all.push(o as THREE.Mesh));
  return all;
};
const works = (line: number): Tended => ({ ...IDLE, at: 'works', has: 'begun', door: 0, grip: 1, line });

describe.each([false, true])('the lathe, drawn, with a conveyor: %s', (conveyor) => {
  const item = made(lathe, { set: { conveyor } }) as Made<LatheSet>, { group, seeThrough, pose } = drawLathe(item);

  it('is as large as its solids, with few meshes', () => {
    pose!(works(5.5), 3);
    const drawn = new THREE.Box3().setFromObject(group), solid = new THREE.Box3();
    for (const { at, size: [l, w, h] } of lathe.solids(item)) solid.expandByPoint(new THREE.Vector3(at.x - l / 2, at.y - w / 2, at.z)).expandByPoint(new THREE.Vector3(at.x + l / 2, at.y + w / 2, at.z + h));
    for (const axis of ['x', 'y'] as const) expect([axis, drawn.min[axis] > solid.min[axis] - 0.15, drawn.max[axis] < solid.max[axis] + 0.15]).toEqual([axis, true, true]);
    expect(Math.abs(drawn.min.z)).toBeLessThan(0.001);
    expect([...meshes(group), ...meshes(seeThrough!)].length).toBeLessThanOrEqual(30);
  });
});

describe('the lathe, drawn', () => {
  const item = made(lathe, { set: {} }) as Made<LatheSet>, { group, seeThrough, pose } = drawLathe(item), program = programOf(item), { lines } = program;
  /** What is on the turret's slide, each with its corners. */
  const carried = () => {
    pose!(works(0), 0);
    const { off, y } = axesOf(item, works(0)), x = onSlope(-off, 0).x, all = meshes(group).filter((o) => Math.abs(o.position.y - y) < 1e-9 && Math.abs(o.position.x - x) < 1e-9);
    expect(all).toHaveLength(2);
    return all.map((o) => {
      const p = o.geometry.attributes.position, seen = new Map(Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i)).map((c) => [c.toArray().map((n) => n.toFixed(4)).join(), c]));
      return { o, corners: [...seen.values()] };
    });
  };

  it('never has its turret touch chuck, jaws or bar, but for the tool that cuts', () => {
    const all = carried(), wrong = new Set<string>(), v = new THREE.Vector3(), { axis, chuck, jaws } = LATHE, HAIR = 0.0004;
    for (let line = 0; line <= lines.length; line += 0.37) {
      pose!(works(line), 0);
      const { rings, floor } = leftAt(program, line), { tool } = axesOf(item, works(line)), left = (z: number) => rings.find((g) => g.from <= z && z < g.to)?.r ?? 0;
      for (const { o, corners } of all) {
        o.updateWorldMatrix(true, false);
        for (const corner of corners) {
          v.copy(corner).applyMatrix4(o.matrixWorld);
          const r = Math.hypot(v.x - axis.x, v.z - axis.z), z = v.y - chuck.face;
          if (r < chuck.r && v.y < chuck.face) wrong.add(`chuck on line ${Math.floor(line)}`);
          if (r < jaws.r && v.y < jaws.end) wrong.add(`jaws on line ${Math.floor(line)}`);
          // The edge that cuts is right where the bar ends.
          if (r < 0.03 && r < Math.min(left(z - HAIR), left(z), left(z + HAIR)) - HAIR && !(tool === DRILL && z > floor - 0.004)) wrong.add(`bar on line ${Math.floor(line)}`);
          if (v.y > ROOM[1] - 0.004 || v.x < LATHE.back) wrong.add(`wall on line ${Math.floor(line)}`);
        }
      }
    }
    expect([...wrong]).toEqual([]);
  });

  it('has no chuck jaw in the bar, closed or open', () => {
    pose!(IDLE, 0);
    const jaws = meshes(group).filter((o) => o.parent !== group && o.position.lengthSq() > 0), v = new THREE.Vector3(), { axis } = LATHE;
    expect(jaws).toHaveLength(3);
    for (const grip of [0, 0.5, 1]) {
      pose!({ ...IDLE, grip }, 0);
      group.updateMatrixWorld(true);
      let nearest = Infinity;
      for (const o of jaws) for (let i = 0; i < o.geometry.attributes.position.count; i++) {
        v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld);
        nearest = Math.min(nearest, Math.hypot(v.x - axis.x, v.z - axis.z));
      }
      // At the corners of their hollow faces they come off a little less.
      expect(nearest).toBeGreaterThan(0.0268 + (1 - grip) * LATHE.jaws.play * 0.9);
      expect(nearest).toBeLessThan(0.0285 + (1 - grip) * LATHE.jaws.play);
    }
  });

  it('shows chips and coolant only while it cuts', () => {
    const wet = () => seeThrough!.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh && o.visible).length;
    pose!(IDLE, 1);
    expect(wet()).toBe(0);
    pose!(works(lines.findIndex((l) => l.how === 'cut') + 0.5), 3);
    expect(wet()).toBeGreaterThan(1);
    pose!(works(lines.findIndex((l) => l.how === 'change') + 0.5), 9);
    expect(wet()).toBe(0);
  });

  it('comes back to where it was after a whole part', () => {
    const at = () => meshes(group).map((o) => [...o.getWorldPosition(new THREE.Vector3()).toArray(), ...o.getWorldQuaternion(new THREE.Quaternion()).toArray()].map((n) => +n.toFixed(6) + 0));
    pose!({ ...IDLE, has: 'raw', grip: 1 }, 0);
    const was = at();
    pose!({ ...works(lines.length), has: 'done', door: 1 }, 7);
    const now = at();
    // The chuck may have gone on by a third of a turn, and the disc by a whole one.
    expect(now.map((v) => v.slice(0, 3))).toEqual(was.map((v) => v.slice(0, 3)));
    now.forEach((v, i) => {
      const same = Math.abs([3, 4, 5, 6].reduce((sum, k) => sum + v[k] * was[i][k], 0));
      expect(Math.min(...[1, 0.5].map((c) => Math.abs(same - c)))).toBeLessThan(1e-4);
    });
  });
});
