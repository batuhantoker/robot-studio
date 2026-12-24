import { describe, expect, it } from 'vitest';
import type { ToolMount } from '@/cad/assembly/mjcf/mounts';
import { buildRig, insertInBody, toolBody, toolSite, withXml } from '@/cad/assembly/mjcf/tool';
import { MaterialSet } from '@/cad/materials/library';
import { forwardKinematics } from '@/core/chain/kinematics/frames';
import { EFFECTOR_KINDS, EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import type { EffectorKind } from '@/core/robot/schema/types';
import { modelChecker } from '@/physics/collision/from-model';
import { chainFromModel } from '@/physics/extract/chain/from-model';
import { ModelHandle } from '@/physics/model/handle';
import { OBJ, state } from '@/physics/runtime/arrays';

describe('a tool compiled into an imported arm', () => {
  const ARM = (flange: string) => `<mujoco><default><geom contype="1" conaffinity="1"/></default><worldbody>
    <body name="base"><geom type="cylinder" size="0.05 0.05" pos="0 0 0.05"/>
      <body name="l1" pos="0 0 0.1"><inertial pos="0.15 0 0" mass="1" diaginertia="0.01 0.01 0.01"/><joint name="j1" axis="0 1 0" range="-3 3"/><geom type="capsule" fromto="0.06 0 0 0.3 0 0" size="0.02"/>
        <body name="l2" pos="0.3 0 0"><inertial pos="0.1 0 0" mass="1" diaginertia="0.01 0.01 0.01"/><joint name="j2" axis="0 1 0" range="-3 3"/><geom type="capsule" fromto="0.05 0 0 0.2 0 0" size="0.02"/>${flange}</body>
      </body>
    </body></worldbody><keyframe><key name="home" qpos="0.2 0.3"/></keyframe></mujoco>`;
  const mount = (body: string): ToolMount => ({ limb: 0, body, pos: [0.2, 0, 0], quat: [Math.SQRT1_2, 0, Math.SQRT1_2, 0] });
  const bytes = (xml: string) => new Map([['robot.xml', new TextEncoder().encode(xml)]]);

  async function fitted(kind: EffectorKind) {
    const rig = buildRig(kind, 0.03, new MaterialSet());
    const files = withXml(bytes(ARM('')), 'robot.xml', [{ body: 'l2', xml: toolBody('Tool', mount('l2'), rig) }]);
    return { rig, h: await ModelHandle.fromFiles(files, 'robot.xml') };
  }

  it('goes inside a body, opening one that was self-closed', () => {
    expect(insertInBody('<a><body name="x" pos="0 0 0"/></a>', 'x', '<site/>')).toBe('<a><body name="x" pos="0 0 0"><site/></body></a>');
    expect(insertInBody('<body name="x"><joint/></body>', 'x', '<site/>')).toBe('<body name="x"><site/><joint/></body>');
    expect(insertInBody('<body name="xy"/>', 'x', '<site/>')).toBeNull();
  });

  it('finds the body in an included file, and refuses a mount with no body', () => {
    const files = new Map([['robot.xml', new TextEncoder().encode('<mujoco/>')], ['arm.xml', new TextEncoder().encode('<body name="x"/>')]]);
    expect(new TextDecoder().decode(withXml(files, 'robot.xml', [{ body: 'x', xml: '<site/>' }]).get('arm.xml'))).toContain('<site/>');
    expect(() => withXml(files, 'robot.xml', [{ body: 'y', xml: '<site/>' }])).toThrow('no body y');
  });

  it('adds no joint, so qpos and the home keyframe stay as they were', async () => {
    const bare = await ModelHandle.fromFiles(bytes(ARM('')), 'robot.xml');
    const { h } = await fitted('parallel');
    const [a, b] = [bare.model, h.model] as unknown as { nq: number; nkey: number; nbody: number }[];
    expect([b.nq, b.nkey]).toEqual([a.nq, a.nkey]);
    expect(b.nbody).toBe(a.nbody + 1);
    bare.dispose();
    h.dispose();
  });

  it('puts the tool point on the working end, and the chain agrees with MuJoCo there', async () => {
    const { h, rig } = await fitted('parallel');
    const mc = chainFromModel(h, ['j1', 'j2'], { site: toolSite(0) });
    const q = [0.4, -0.7];
    const d = state(h.data);
    d.qpos.set(q);
    h.mj.mj_kinematics(h.model, h.data);
    const s = h.id(OBJ.site, toolSite(0));
    const tip = forwardKinematics(mc.chain, q);
    expect(Math.hypot(...tip.p.map((v, k) => v - d.site_xpos[3 * s + k]))).toBeLessThan(1e-9);
    // Tool +z runs along l2's x here, so the point stands reach beyond the flange.
    const at = [0.2 + rig.reach, 0, 0];
    expect(Math.hypot(...mc.chain.tip.p.map((v, k) => v - at[k]))).toBeLessThan(1e-5);
    h.dispose();
  });

  it('hits the floor and the arm through its own hull', async () => {
    const { h } = await fitted('parallel');
    const tool = h.id(OBJ.body, 'Tool');
    const rest = new Float64Array(2);
    const c = modelChecker(h, { qposAdr: [0, 1], rest, home: [0, 0], floorZ: -0.13, tol: 1e-4, tools: [tool] });
    expect(c.hit([0, 0])).toBeNull();
    // Only the tool reaches the floor here: the links stay above it.
    expect(c.hit([0, 1.57])).toEqual({ a: 'Tool', b: 'floor' });
    // Folded back, the tool lands in the base.
    const hit = c.hit([0, 2.85]);
    expect(hit && [hit.a, hit.b].sort()).toEqual(['Tool', 'base']);
    c.dispose();
    h.dispose();
  });

  it('has a rig for every tool: jaws, a cup or nothing to grip with', () => {
    for (const { kind } of EFFECTOR_LIST) {
      const rig = buildRig(kind, 0.03, new MaterialSet());
      expect(rig.tool.approach).toEqual([0, 0, 1]);
      expect(rig.tool.beyond).toBe(0);
      expect(!!rig.grip).toBe(EFFECTOR_KINDS[kind].grips);
      expect(rig.reach).toBeGreaterThan(0);
    }
  });
});
