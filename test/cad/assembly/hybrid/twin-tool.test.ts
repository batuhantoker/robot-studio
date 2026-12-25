import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
import { sessionFromTwin } from '@/app/robots/load/from-twin';
import { restTwin } from '@/app/robots/load/twin-rest';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import { toStudioDict } from '@/core/robot/io/export';
import { parseRobot } from '@/core/robot/schema/parse';
import { fetchFromPack, pack, robots } from '../../../support/pack';

describe.skipIf(!pack)('a twin of a CAD arm', () => {
  beforeAll(fetchFromPack);

  describe('with a tool', () => {
    const arm = () => robots.find((r) => r.id === 'armor-motoman-mh5')!;
    const seat = { catalogId: 'armor-motoman-mh5', chainIndex: 0 };

    async function bare() {
      const s = await sessionFromCatalog(arm(), undefined, null);
      const l = s.limbs[0];
      return { s, l, spec: restTwin(l.chain, 'mh5_twin', l.index.map((i) => s.torqueLimits[i]), limbQ(l, s.home)).spec };
    }

    it('draws nothing past the CAD on a bare flange', async () => {
      const { s, spec } = await bare();
      const t = await sessionFromTwin('t', spec, seat, arm());
      expect(spec.effector).toBe('flange');
      expect(t.assembly.effector).toBeUndefined();
      expect(t.rigs).toEqual([null]);
      expect(t.grips).toBe(false);
      t.dispose();
      s.dispose();
    });

    it('wears a gripper where the arm itself wears it, and grips with it', async () => {
      const { s, spec } = await bare();
      const fitted = await sessionFromCatalog(arm(), undefined, 'parallel');
      const t = await sessionFromTwin('t', { ...spec, effector: 'parallel' }, seat, arm());
      const rig = t.rigs[0]!;
      expect(t.grips).toBe(true);
      expect(rig.kind).toBe('parallel');
      expect(t.assembly.modules.some((m) => m.id === 'tool')).toBe(true);
      expect(t.assembly.hull!.some((v) => v.module === 'tool')).toBe(true);
      const f = chainFrames(t.limbs[0].chain, t.home).tip;
      const out = f.R.length ? [0, 1, 2].map((r) => f.R[3 * r] * rig.tool.approach[0] + f.R[3 * r + 1] * rig.tool.approach[1] + f.R[3 * r + 2] * rig.tool.approach[2]) : [];
      const end = f.p.map((v, k) => v + out[k] * rig.tool.beyond);
      const real = chainFrames(fitted.limbs[0].chain, limbQ(fitted.limbs[0], fitted.home)).tip.p;
      expect(Math.hypot(...end.map((v, k) => v - real[k]))).toBeLessThan(1e-3);
      t.dispose();
      fitted.dispose();
      s.dispose();
    });

    it('gives the tool the room at home the catalog arm gives it, so no contact there passes as designed', async () => {
      const robot = robots.find((r) => r.id === 'armor-mitsubishi-rh6crh6020')!;
      const s = await sessionFromCatalog(robot, undefined, null);
      const l = s.limbs[0], spec = restTwin(l.chain, 'rh6_twin', l.index.map((i) => s.torqueLimits[i]), limbQ(l, s.home)).spec;
      const fit = { catalogId: robot.id, chainIndex: 0 };
      const at = (t: { joints: { name: string }[]; home: number[] }) => t.home[t.joints.findIndex((j) => j.name === 'rh6crh6020_joint_3')];
      const fitted = await sessionFromCatalog(robot, undefined, 'parallel');
      const t = await sessionFromTwin('t', { ...spec, effector: 'parallel' }, fit, robot);
      expect(at(t)).toBeCloseTo(at(fitted), 6);
      t.dispose();
      const none = await sessionFromTwin('t', spec, fit, robot);
      expect(at(none)).toBeCloseTo(at(s), 6);
      none.dispose();
      fitted.dispose();
      s.dispose();
    });

    it('does not lift the floor for it', async () => {
      const { s, spec } = await bare();
      const [a, b] = [await sessionFromTwin('a', spec, seat, arm()), await sessionFromTwin('b', { ...spec, effector: 'suction' }, seat, arm())];
      expect(b.assembly.floorZ).toBeCloseTo(a.assembly.floorZ, 9);
      a.dispose();
      b.dispose();
      s.dispose();
    });

    it('draws a joint with an edited axis inside the real link it replaces', async () => {
      const { s, spec } = await bare();
      const raw = toStudioDict(spec) as { links: { axis: number[] }[] };
      const last = raw.links.length - 1, swapped = raw.links[last].axis.map((_, k) => (k === 1 ? 1 : 0));
      const moved = parseRobot({ ...raw, links: raw.links.map((l, i) => (i === last ? { ...l, axis: swapped } : l)) });
      const [a, b] = [await sessionFromTwin('a', spec, seat, arm()), await sessionFromTwin('b', moved, seat, arm())];
      const width = (t: typeof a) => {
        const box = new THREE.Box3();
        t.assembly.root.traverse((o) => {
          if (o.userData.module === `joint:${spec.links[last].name}`) box.expandByObject(o);
        });
        return box.getSize(new THREE.Vector3()).toArray().sort((x, y) => x - y)[1];
      };
      expect(b.assembly.modules.at(-1)!.kind).toMatch(/procedural/);
      expect(width(b)).toBeLessThan(1.3 * width(a));
      a.dispose();
      b.dispose();
      s.dispose();
    });

    it('moves with the last link when its length is edited', async () => {
      const { s, spec } = await bare();
      const raw = toStudioDict({ ...spec, effector: 'parallel' }) as { links: { offset: number[] }[] };
      const links = raw.links.map((l, i) => (i === raw.links.length - 1 ? { ...l, offset: l.offset.map((v, k) => v + (k === 0 ? 0.05 : 0)) } : l));
      const [a, b] = [await sessionFromTwin('a', { ...spec, effector: 'parallel' }, seat, arm()), await sessionFromTwin('b', parseRobot({ ...raw, links }), seat, arm())];
      const x = (t: typeof a) => t.assembly.effector!.group.position.x;
      expect(x(b) - x(a)).toBeCloseTo(0.05, 6);
      a.dispose();
      b.dispose();
      s.dispose();
    });
  });
});
