/** A tool weighs in the lists what it weighs in the model. */
import { expect, it } from 'vitest';
import { takesTool, toolWeight } from '@/app/library/builder/tool-weight';
import { armFit } from '@/cad/assembly/mjcf/mounts';
import { buildRig, toolBody } from '@/cad/assembly/mjcf/tool';
import { MaterialSet } from '@/cad/materials/library';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';

it('scales one tool of each kind to the weight and length it is compiled with', () => {
  for (const arm of ['ur5e', 'armor-kawasaki-bxp210l']) {
    const { size, mounts } = armFit(arm)!;
    for (const { kind } of EFFECTOR_LIST.filter((e) => e.kind !== 'flange')) {
      const rig = buildRig(kind, size, new MaterialSet());
      const compiled = Number(/mass="([\d.]+)"/.exec(toolBody('tool', mounts[0], rig))![1]);
      const listed = toolWeight(arm, kind);
      expect(listed.kg / compiled, `${kind} on ${arm}`).toBeCloseTo(1, 3);
      expect(listed.length).toBeCloseTo(rig.reach, 6);
    }
  }
});

it('adds nothing for a bare flange, or on an arm with a gripper or a tool of its own', () => {
  const nothing = { kg: 0, length: 0 };
  expect(toolWeight('ur5e', null)).toEqual(nothing);
  expect(toolWeight('franka_panda', 'parallel')).toEqual(nothing);
  expect(toolWeight('armor-tattotronix', 'suction')).toEqual(nothing);
  expect(['ur5e', 'franka_panda', 'armor-tattotronix', 'nobody'].map(takesTool)).toEqual([true, false, false, false]);
});
