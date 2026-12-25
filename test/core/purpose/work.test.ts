/** What the checks say of a robot with a purpose, on made-up parts: an arm for 12 kg with a tool of 2 kg. */
import { describe, expect, it } from 'vitest';
import { checkBuild } from '@/core/build/checks/check';
import type { RobotBuild } from '@/core/build/recipe';
import { toolSuits, workOf } from '@/core/purpose/work';
import { arm, loadout, rating } from '../build/checks/parts';

const build = (more: Partial<RobotBuild>): RobotBuild => ({ base: 'cart', arm: 'arm', tool: 'sander', at: { x: 0, y: 0, yaw: 0 }, load: 2, purpose: 'sand', ...more });
const free = { grips: () => true, takes: () => true }, kept = { grips: () => true, takes: () => false };
const said = (b: RobotBuild, info = free, more = {}) => checkBuild(loadout({ load: b.load, work: workOf(b, info), ...more })).findings.map((f) => [f.level, f.part, f.text]);
const weak = { arm: arm({}, rating(20, 3)) };

describe('a robot with a purpose', () => {
  it('is said nothing about when its arm is strong enough and its tool the right one', () => {
    expect(said(build({}))).toEqual([]);
    expect(workOf(build({ purpose: undefined }), free)).toBeUndefined();
    expect([workOf(build({}), free)!.low, workOf(build({ purpose: 'palletize', tool: 'suction' }), free)!.low]).toEqual([false, true]);
  });

  it('presses with what its tool leaves the arm', () => {
    // 3 kg less the tool's 2 is 1 kg, 9.8 N: too little for any sanding.
    const text = 'Sanding pushes with 13 to 67 N; the Arm has 9 N left beside its tool.';
    expect(said(build({}), free, weak)).toEqual([['stop', 'arm', text]]);
    expect(said(build({ load: 0.5 }), free, weak)).toEqual([['stop', 'arm', text]]);
    // It has 98 N, not 118.
    expect(said(build({ load: 12 }))[0][2]).toBe('Sanding pushes with 13 to 67 N; the Arm has 98 N left beside its tool.');
    // Lifting is no pushing.
    expect(said(build({ purpose: 'pick', tool: 'parallel', load: 12 }))[0][2]).toBe('The Arm lifts 12 kg; the tool and 12 kg weigh 14 kg.');
  });

  it('is told which tool it takes', () => {
    expect(said(build({ tool: 'parallel' }))).toEqual([['care', 'tool', 'Sanding takes an orbital sander; this robot has a parallel gripper.']]);
    expect(said(build({ tool: null }))[0][2]).toBe('Sanding takes an orbital sander; this robot has no tool.');
    expect(said(build({ tool: null }), kept)[0][2]).toBe('Sanding takes an orbital sander; this robot has the tool its arm came with.');
    expect(said(build({ purpose: 'pick', tool: 'torch' }))[0][2]).toBe('Picking takes a parallel gripper; this robot has a welding torch.');
  });

  it('may grip with any gripper, its own too, and look with none', () => {
    expect(said(build({ purpose: 'pick', tool: 'carton_clamp' }))).toEqual([]);
    expect(said(build({ purpose: 'carry', tool: null }), kept)).toEqual([]);
    for (const tool of [null, 'torch'] as const) expect(said(build({ purpose: 'check', tool }))).toEqual([]);
    expect([toolSuits('sand', 'sander'), toolSuits('sand', 'spindle'), toolSuits('load', 'suction'), toolSuits('check', 'torch'), toolSuits('check', 'flange')]).toEqual([true, false, true, false, true]);
    // Nothing fits a job there is no tool for, and nothing is said about it.
    expect(said(build({ purpose: 'spot' }))).toEqual([]);
  });
});
