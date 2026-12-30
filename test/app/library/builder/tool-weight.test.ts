/** A tool weighs in the lists what it weighs in the model, and suits the arm that wears it. */
import { expect, it } from 'vitest';
import { toolWeight } from '@/app/library/builder/tool-weight';
import { takesTool } from '@/app/robots/tools/fitted';
import { armFit } from '@/cad/assembly/mjcf/mounts';
import arms from '@/cad/assembly/mjcf/mounts.json';
import { buildRig, toolBody } from '@/cad/assembly/mjcf/tool';
import { MaterialSet } from '@/cad/materials/library';
import { armPart } from '@/core/build/parts/table';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import { sizeOn, toolProduct } from '@/core/robot/effectors/products';
import { PANELS } from '@/core/site/products/car/panels';

it('scales one tool of each kind to the weight and length it is compiled with', () => {
  for (const arm of ['ur5e', 'armor-kawasaki-bxp210l']) {
    const fit = armFit(arm)!, { mounts } = fit;
    for (const { kind } of EFFECTOR_LIST.filter((e) => e.kind !== 'flange')) {
      const rig = buildRig(kind, sizeOn(kind, fit), new MaterialSet());
      const compiled = Number(/mass="([\d.]+)"/.exec(toolBody('tool', mounts[0], rig))![1]);
      const listed = toolWeight(arm, kind);
      expect(listed.kg / compiled, `${kind} on ${arm}`).toBeCloseTo(1, 3);
      expect(listed.length).toBeCloseTo(rig.reach, 6);
    }
  }
});

it('leaves an arm most of what it lifts, as far as the real tool does', () => {
  const larger = Object.keys(arms).filter((id) => armPart(id)?.rating?.payload && armFit(id)!.size > toolProduct('vacuum_pad')!.size);
  expect(larger.length).toBeGreaterThan(20);
  for (const id of larger) for (const { kind, grips } of EFFECTOR_LIST.filter((e) => !toolProduct(e.kind)?.fixed)) expect(toolWeight(id, kind).kg, `${kind} on ${id}`).toBeLessThan(Math.max(0.401 * armPart(id)!.rating!.payload!, grips ? 0 : 1.001 * (toolProduct(kind)?.mass ?? 0)));
});

it('weighs the same on every arm when it is built for one part, and robots for cars lift that part with it', () => {
  const arms = ['ur5e', 'armor-abb-irb2400', 'armor-abb-irb6640', 'armor-kawasaki-bxp210l'], [first, ...others] = arms.map((id) => toolWeight(id, 'wheel_gripper'));
  for (const one of others) expect(one).toEqual(first);
  for (const id of arms.slice(2)) expect(armPart(id)!.rating!.payload! - first.kg, id).toBeGreaterThan(2 * PANELS['wheel-front-left'].mass);
});

it('adds nothing for a bare flange, or on an arm with a gripper or a tool of its own', () => {
  const nothing = { kg: 0, length: 0 };
  expect(toolWeight('ur5e', null)).toEqual(nothing);
  expect(toolWeight('franka_panda', 'parallel')).toEqual(nothing);
  expect(toolWeight('armor-tattotronix', 'suction')).toEqual(nothing);
  expect(['ur5e', 'franka_panda', 'armor-tattotronix', 'nobody'].map(takesTool)).toEqual([true, false, false, false]);
});
