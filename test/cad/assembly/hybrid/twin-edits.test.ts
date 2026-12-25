import type * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
import { sessionFromTwin } from '@/app/robots/load/from-twin';
import { restTwin } from '@/app/robots/load/twin-rest';
import { pose } from '@/app/robots/session';
import { cadPlan } from '@/cad/assembly/hybrid/match';
import type { Assembly } from '@/cad/assembly/types';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import { homePose } from '@/core/robot/config/pose';
import { toStudioDict } from '@/core/robot/io/export';
import { parseRobot } from '@/core/robot/schema/parse';
import type { RobotSpec } from '@/core/robot/schema/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';

describe.skipIf(!pack)('a twin of a CAD arm', () => {
  const ur5e = robots.find((r) => r.id === 'ur5e')!;
  const ref = { catalogId: 'ur5e', chainIndex: 0 };

  beforeAll(fetchFromPack);

  async function twin() {
    const s = await sessionFromCatalog(ur5e, undefined, null);
    const l = s.limbs[0];
    const made = restTwin(l.chain, 'ur5e_twin', l.index.map((i) => s.torqueLimits[i]), limbQ(l, s.home));
    return { s, l, made, raw: toStudioDict(made.spec) as { links: Record<string, unknown>[] } };
  }

  const edited = (raw: { links: Record<string, unknown>[] }, patch: Record<string, unknown>) =>
    parseRobot({ ...raw, links: raw.links.map((l, i) => (i === 0 ? { ...l, ...patch } : l)) });

  /** Every drawn vertex of a module, as posed at rest. */
  function meshOf(a: Assembly, module: string): number[] {
    const out: number[] = [];
    a.root.traverse((o) => {
      const m = o as THREE.Mesh;
      let owner: THREE.Object3D | null = m;
      while (owner && owner.userData.module === undefined) owner = owner.parent;
      if (m.isMesh && owner?.userData.module === module && m.geometry.attributes.position) out.push(...(m.geometry.attributes.position.array as Float32Array).slice(0, 600));
    });
    return out;
  }

  const kinds = (a: Assembly) => a.modules.map((m) => m.kind);
  const open = (spec: RobotSpec) => sessionFromTwin('t', spec, ref, ur5e);

  it('opens standing as the robot stands, with gains sized to the arm', async () => {
    const { s, l, made } = await twin();
    const t = await open(made.spec);
    const robot = chainFrames(l.chain, limbQ(l, s.home)).tip.p;
    const tip = chainFrames(t.limbs[0].chain, homePose(made.spec)).tip.p;
    expect(Math.hypot(...robot.map((v, k) => v - tip[k]))).toBeLessThan(1e-6);
    expect(made.spec.links[1].kp).toBeGreaterThan(500);
    expect(made.spec.links[1].kd).toBeGreaterThan(30);
    // Light wrists get less than heavy shoulders: per joint, not one number.
    expect(made.spec.links[5].kp).toBeLessThan(made.spec.links[1].kp / 5);
    t.dispose();
    s.dispose();
  });

  it('agrees with MuJoCo at its home', async () => {
    const { s, made } = await twin();
    const t = await open(made.spec);
    expect(pose(t, t.home, 0).agreement).toBeLessThan(1e-6);
    t.dispose();
    s.dispose();
  });

  it('keeps its real CAD and the same mesh through a mass edit', async () => {
    const { s, made, raw } = await twin();
    const [a, b] = [await open(made.spec), await open(edited(raw, { mass: 9 }))];
    expect(kinds(b.assembly)).toEqual(kinds(a.assembly));
    expect(kinds(b.assembly).some((k) => k.includes('procedural'))).toBe(false);
    expect(meshOf(b.assembly, 'joint:shoulder_pan_joint')).toEqual(meshOf(a.assembly, 'joint:shoulder_pan_joint'));
    [a, b, s].forEach((x) => x.dispose());
  });

  it('keeps the same mesh through a radius edit', async () => {
    const { s, made, raw } = await twin();
    const [a, b] = [await open(made.spec), await open(edited(raw, { radius: 0.08 }))];
    expect(kinds(b.assembly)).toEqual(kinds(a.assembly));
    expect(meshOf(b.assembly, 'joint:shoulder_pan_joint')).toEqual(meshOf(a.assembly, 'joint:shoulder_pan_joint'));
    [a, b, s].forEach((x) => x.dispose());
  });

  it.each([['along the link', [0, -0.16, 0]], ['sideways', [0.02, -0.138, 0]], ['up', [0, -0.138, 0.03]]])('reshapes the real mesh for an offset edit %s', async (_, offset) => {
    const { s, made, raw } = await twin();
    const [a, b] = [await open(made.spec), await open(edited(raw, { offset }))];
    expect(b.assembly.modules.find((m) => m.label === 'shoulder_pan_joint')?.kind).toBe('CAD · stretched');
    expect(kinds(b.assembly).some((k) => k.includes('procedural'))).toBe(false);
    expect(meshOf(b.assembly, 'joint:shoulder_pan_joint')).not.toEqual(meshOf(a.assembly, 'joint:shoulder_pan_joint'));
    [a, b, s].forEach((x) => x.dispose());
  });

  it('still goes procedural when the joint itself changes', async () => {
    const { s, made } = await twin();
    const link = { ...made.spec.links[0], joint: 'prismatic' as const };
    expect(cadPlan(link, 0, made)).toBeNull();
    s.dispose();
  });

  it('is cut from the bare arm, so a fitted tool does not stretch its last link', async () => {
    const s = await sessionFromCatalog(ur5e, undefined, 'spindle');
    const l = s.limbs[0];
    const made = restTwin(s.bareChains![0], 'ur5e_twin', l.index.map((i) => s.torqueLimits[i]), limbQ(l, s.home));
    const t = await open(made.spec);
    expect(kinds(t.assembly)).not.toContain('CAD · stretched');
    [t, s].forEach((x) => x.dispose());
  });
});
