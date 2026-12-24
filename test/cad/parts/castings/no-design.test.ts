import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lowestSolidZ } from '@/cad/common/lowest';
import { chainFrames, zeroPose } from '@/core/chain/kinematics/frames';
import { homePose } from '@/core/robot/config/pose';
import { parseRobot } from '@/core/robot/schema/parse';
import type { RobotSpec } from '@/core/robot/schema/types';
import { blankRobot } from '@/ui/builder/edit';
import { contactProbe } from '../../../support/casting-gate/contact';

const read = (path: string) => JSON.parse(fs.readFileSync(new URL(`../../../../presets/${path}.json`, import.meta.url), 'utf8'));

describe('castings with no design data', () => {
  const robots: [string, () => RobotSpec][] = [
    ['the Builder\'s blank robot', () => parseRobot(blankRobot())],
    ['Universal Robots UR5e', () => parseRobot({ ...read('studio/ur5e'), design: {} })],
    ['ABB IRB 120', () => parseRobot({ ...read('studio/irb120'), design: {} })],
    ['the 4-DOF Arm\'s chain without its sidecar', () => parseRobot({ ...read('serial-arm/original_4dof'), design: {} })],
    ['iiwa kinematics without its data', () => { const { design: _, ...raw } = read('studio/iiwa14'); return parseRobot({ ...raw, design: {} }); }],
  ];
  for (const [name, make] of robots) {
    it(`${name}: touches nothing at zero, and every body has a hull`, async () => {
      const spec = make();
      const p = await contactProbe(spec);
      expect([...p.at(zeroPose(p.chain))]).toEqual([]);
      const hulled = new Set(p.asm.hull!.map((v) => v.module));
      for (const m of p.asm.modules) if (m.id === 'base' || m.id.startsWith('link:')) expect(hulled.has(m.id), m.id).toBe(true);
      // The floor is measured at home; other poses may legitimately dip below it.
      p.asm.update([chainFrames(p.chain, homePose(spec))], 0);
      expect(lowestSolidZ(p.asm.root)).toBeGreaterThanOrEqual(p.asm.floorZ - 1e-6);
      p.dispose();
    });
  }
});
