import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contactTol, moduleLabel } from '@/app/robots/contact';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import { toMjcf } from '@/core/mjcf/writer/serial-arm';
import { type Bars, barsOf, pendulumMotions } from '@/core/motion/generators/double-pendulum';
import { isPendulum } from '@/core/robot/config/pendulum';
import { reachEstimate } from '@/core/robot/config/pose';
import { parseRobot } from '@/core/robot/schema/parse';
import { hullChecker } from '@/physics/collision/from-hull';
import { contactProbe } from '../../support/casting-gate/contact';

const json = (name: string) => JSON.parse(fs.readFileSync(`presets/studio/${name}.json`, 'utf8'));
const spec = parseRobot(json('double_pendulum'));
const bars = barsOf(spec) as Bars;

describe('the rig', () => {
  it('turns all the way round, either link, and touches nothing', async () => {
    const probe = await contactProbe(spec);
    const checker = (await hullChecker(probe.chain, probe.asm.hull!, { home: spec.home!, floorZ: probe.asm.floorZ, tol: contactTol(reachEstimate(spec)), label: moduleLabel(probe.asm) }))!;
    try {
      for (let a = 0; a < 36; a++) for (let b = 0; b < 36; b++) {
        const q = [(a / 36) * 2 * Math.PI, (b / 36) * 2 * Math.PI];
        expect([q, checker.hit(q)]).toEqual([q, null]);
      }
    } finally {
      checker.dispose();
      probe.dispose();
    }
  }, 60000);

  it('hangs clear of the floor at the bottom of its swing', async () => {
    const probe = await contactProbe(spec);
    try {
      expect(spec.base[2] - bars.l[0] - bars.l[1] - 0.0373).toBeGreaterThan(0.1);
      expect(probe.asm.floorZ).toBe(0);
    } finally {
      probe.dispose();
    }
  });

  it('is told apart by its plain joints', () => {
    expect(isPendulum(spec)).toBe(true);
    expect(isPendulum(parseRobot(json('planar_2r')))).toBe(false);
  });

  it('has joints with no stops, in the chain and the model', () => {
    expect(chainFromSpec(spec).joints.every((j) => j.continuous)).toBe(true);
    const xml = toMjcf(spec);
    expect(xml).not.toContain('range="-3.14');
    expect(xml.match(/limited="false"/g)).toHaveLength(2);
    expect(toMjcf(parseRobot(json('planar_2r')))).toContain('limited="true"');
  });

  it('has no model to integrate once its links are not a hanging pair', () => {
    const raw = json('double_pendulum');
    raw.links[1].offset = [0.1, 0, -0.25];
    expect(barsOf(parseRobot(raw))).toBeNull();
    expect(pendulumMotions(parseRobot(raw))).toEqual([]);
  });
});
