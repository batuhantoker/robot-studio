/** Tools that run on the arm being steered: they start, stop and leave their mark where the tip goes. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Process, wipeWithSetting } from '@/app/modes/pilot/arm/process';
import type { ArmTool } from '@/app/modes/pilot/arm/tool';
import { Store } from '@/app/state/store';
import type { Studio } from '@/app/studio/studio';
import type { Laid, RunControl } from '@/cad/parts/effectors/types';
import type { Viewport } from '@/scene/viewport/viewport';

const FRAME = 1 / 60;

/** A tool that points straight down with its tip at `tip`, over a floor at 0 and a table 0.4 m high that ends at x = 0.5. */
function bench(run: Partial<RunControl>) {
  const overlay = new THREE.Group(), bystanders = new THREE.Group(), tip = new THREE.Vector3(0, 0, 0.41);
  const top = (x: number) => (x < 0.5 ? 0.4 : 0), calls: [number, number, number][] = [];
  const viewport = {
    overlay, bystanders, supportBelow: (x: number) => top(x),
    sceneryHit: ({ origin, direction }: THREE.Ray) => (direction.z < 0 && origin.x < 0.5 ? { point: new THREE.Vector3(origin.x, origin.y, 0.4), top: true } : null),
  } as unknown as Viewport;
  const control: RunControl = { label: 'Go', set: (...a) => void calls.push(a), ...run };
  const tool = {
    rig: { run: control, tool: { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0 } },
    at: () => ({ p: tip.toArray(), R: [1, 0, 0, 0, 1, 0, 0, 0, 1] }), toWorld: (p: number[]) => overlay.localToWorld(new THREE.Vector3(...p)),
  };
  let changes = 0;
  const process = new Process(viewport, tool as unknown as ArmTool, () => changes++);
  const go = (seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += FRAME) process.work([], FRAME); };
  const mesh = () => bystanders.children[0] as THREE.InstancedMesh | undefined;
  const mark = (i: number) => { const m = new THREE.Matrix4(); mesh()!.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(mesh()!.matrixWorld); };
  return { process, tool, tip, go, calls, mesh, mark, overlay, bystanders, changes: () => changes };
}

const GLUE: Laid = { look: 'glue', wide: 0.01, within: 0.03 };

describe('a tool that runs', () => {
  it('comes up to speed, goes on, and slows to a stop', () => {
    const { process, go, calls } = bench({});
    expect(process.toggle()).toBe(true);
    go(1);
    expect(calls[0][0]).toBeLessThan(0.1);
    expect(calls.at(-1)![0]).toBe(1);
    expect(calls.at(-1)![1]).toBeGreaterThan(0.6);
    process.toggle();
    go(1);
    expect(calls.at(-1)![0]).toBe(0);
    const n = calls.length;
    go(0.5);
    expect(calls.length).toBe(n);
  });

  it('goes on turning from where it stood when it starts again', () => {
    const { process, go, calls } = bench({});
    process.toggle();
    go(1);
    process.toggle();
    go(1);
    const { 1: before } = calls.at(-1)!;
    process.toggle();
    go(FRAME);
    expect(calls.at(-1)![1]).toBeGreaterThanOrEqual(before);
  });

  it('is told how far the surface ahead is', () => {
    const { process, go, calls, tip } = bench({});
    process.toggle();
    go(FRAME);
    expect(calls.at(-1)![2]).toBeCloseTo(0.01, 6);
    tip.x = 0.6;
    go(FRAME);
    expect(calls.at(-1)![2]).toBeCloseTo(0.41, 6);
  });

  it('is nothing to a tool without one', () => {
    const { process, tool } = bench({});
    (tool.rig as { run?: RunControl }).run = undefined;
    expect(process.toggle()).toBe(false);
  });

  it('shows its light at the tip, only while it runs', () => {
    const glow = new THREE.Group(), { process, go, overlay } = bench({ glow });
    process.toggle();
    go(0.2);
    expect(glow.parent).toBe(overlay);
    expect(glow.position.z).toBeCloseTo(0.41, 9);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(glow.quaternion).z).toBeCloseTo(-1, 9);
    process.toggle();
    go(1);
    expect(glow.parent).toBeNull();
  });
});

describe('what it lays', () => {
  it('lies on the surface along the way the tip went, and only where that is near', () => {
    const { process, go, tip, mark, mesh } = bench({ lays: GLUE });
    process.toggle();
    for (let i = 0; i < 20; i++) { tip.x += 0.01; go(FRAME); }
    expect(mesh()!.count).toBeGreaterThan(15);
    expect(mark(3).z).toBeCloseTo(0.4, 6);
    expect(process.state().far).toBe(false);
    const n = mesh()!.count;
    tip.set(0.6, 0, 0.41);
    go(0.2);
    expect(process.state().far).toBe(true);
    expect(mesh()!.count).toBe(n);
  });

  it('stays where it is while a robot that drives moves the world', () => {
    const { process, go, bystanders, mark } = bench({ lays: GLUE });
    process.toggle();
    go(FRAME);
    bystanders.position.x = -0.2;
    bystanders.updateMatrixWorld(true);
    expect(mark(0).x).toBeCloseTo(-0.2, 6);
    go(FRAME);
    // The tip stands where it stood, so the world has gone by under it.
    expect(mark(5).x).toBeGreaterThan(-0.2);
  });

  it('is one spot of a gun that presses against its own arm, or none in the air: it stops by itself either way', () => {
    for (const x of [0, 0.6]) {
      const { process, go, mesh, tip, changes } = bench({ lays: { look: 'weld', wide: 0.008, within: 0.06, after: 1 }, behind: 0.17 });
      tip.x = x;
      process.toggle();
      go(0.8);
      expect([process.state().running, process.state().far, mesh()]).toEqual([true, false, undefined]);
      go(1);
      expect([process.on, changes(), mesh()?.count]).toEqual([false, 1, x ? undefined : 1]);
    }
  });

  it('is one screw to a start, and then the tool stops by itself', () => {
    const { process, go, mesh, changes } = bench({ lays: { look: 'screw', wide: 0.01, within: 0.03, after: 1 } });
    process.toggle();
    go(0.8);
    expect([process.on, mesh()]).toEqual([true, undefined]);
    go(1);
    expect([process.on, mesh()!.count, changes()]).toEqual([false, 1, 1]);
    process.toggle();
    go(2);
    expect(mesh()!.count).toBe(2);
  });

  it('does not hang over an edge when it is wide', () => {
    const { process, go, tip, mesh } = bench({ lays: { look: 'paint', wide: 0.05, spread: 0.6, within: 0.3 } });
    process.toggle();
    tip.set(0.2, 0, 0.5);
    go(FRAME);
    const wide = (i: number) => { const m = new THREE.Matrix4(); mesh()!.getMatrixAt(i, m); return 2 * new THREE.Vector3().setFromMatrixScale(m).x; };
    expect(wide(0)).toBeCloseTo(0.05 + 0.6 * 0.1, 6);
    tip.x = 0.47;
    go(FRAME);
    expect(wide(mesh()!.count - 1)).toBeLessThan(0.07);
    const n = mesh()!.count;
    tip.x = 0.499;
    go(FRAME);
    expect(mesh()!.count).toBe(n);
  });

  it('is gone when it is wiped away, and when Pilot is left', () => {
    const { process, go, bystanders } = bench({ lays: GLUE });
    for (const end of ['wipe', 'exit'] as const) {
      if (!process.on) process.toggle();
      go(FRAME);
      expect(bystanders.children).toHaveLength(1);
      process[end]();
      expect(bystanders.children).toHaveLength(0);
    }
    expect(process.on).toBe(false);
  });

  it('goes on with one trace when the next arm lays the same', () => {
    const { process, tool, go, mesh, tip } = bench({ lays: GLUE });
    process.toggle();
    go(FRAME);
    process.stop();
    tool.rig.run = { ...tool.rig.run, lays: { ...GLUE } };
    tip.x = 0.3;
    process.toggle();
    go(FRAME);
    expect(mesh()!.count).toBe(2);
  });
});

it('goes when another setting is chosen, not when only its floor or light is', () => {
  const store = new Store({ surroundings: { environment: 'lab', floor: 'grid' } }) as unknown as Studio['store'], { surroundings } = store.state;
  let wiped = 0;
  wipeWithSetting(store, () => wiped++);
  store.set({ surroundings: { ...surroundings, motion: false } });
  expect(wiped).toBe(0);
  store.set({ surroundings: { ...surroundings, environment: 'machine' } });
  store.set({ surroundings: { ...surroundings, environment: 'machine' } });
  expect(wiped).toBe(1);
});
