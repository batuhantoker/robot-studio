/** Jaws that open and close beside another robot. */
import { describe, expect, it } from 'vitest';
import { Gripper } from '@/app/controller/pilot/arm/gripper';
import type { ArmTool } from '@/app/controller/pilot/arm/tool';
import type { Viewport } from '@/scene/viewport/viewport';

const FRAME = 1 / 60;

/** Jaws from 0 to 100 mm, drawn as one finger joint, and how much air another robot has beside them at an opening. */
function jaws(air: (gap: number) => number) {
  let gap = 0.1;
  const q = [0], tool = {
    rig: { grip: { min: 0, max: 0.1, rest: 0.1, set: (g: number) => void (gap = g) } }, fingers: [{ at: 0, shut: 1, per: -10 }],
    s: { neighbours: () => (air(gap) < 0.002 ? [{ a: 'finger', b: 'G1 · hand', robot: 'r2', dist: air(gap) }] : []) },
  };
  const g = new Gripper({} as Viewport, tool as unknown as ArmTool);
  g.seat();
  const run = (closed: boolean, seconds = 1) => {
    g.closed = closed;
    let held = null;
    for (let t = 0; t < seconds; t += FRAME) held = g.jaws(q, FRAME);
    return held;
  };
  return { q, run, gap: () => gap };
}

describe('the jaws of an arm being steered', () => {
  it('shut and open all the way with nobody near', () => {
    const { q, run, gap } = jaws(() => 1);
    expect(run(true)).toBeNull();
    expect([gap(), q[0]]).toEqual([0, 1]);
    expect(run(false)).toBeNull();
    expect(gap()).toBeCloseTo(0.1, 9);
    expect(q[0]).toBeCloseTo(0, 9);
  });

  it('stop at what another robot has between them, say so, and open again', () => {
    // Its hand is 50 mm thick, in the middle.
    const { q, run, gap } = jaws((g) => (g - 0.05) / 2);
    expect(run(true, 2)).toMatchObject({ a: 'finger', b: 'G1 · hand' });
    expect(gap()).toBeGreaterThanOrEqual(0.054);
    expect(gap()).toBeLessThan(0.057);
    expect(q[0]).toBeCloseTo(1 - 10 * gap(), 9);
    expect(run(false)).toBeNull();
    expect(gap()).toBeCloseTo(0.1, 9);
  });

  it('open no further than another robot beside them leaves room for', () => {
    let near = false;
    const { run, gap } = jaws((g) => (near ? 0.08 - g : 1));
    run(true);
    near = true;
    expect(run(false)).toMatchObject({ b: 'G1 · hand' });
    expect(gap()).toBeLessThanOrEqual(0.078);
    expect(gap()).toBeGreaterThan(0.075);
  });
});
