/** What a robot built from parts has to play: the motions of its base with the arm held, and those of its arm. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MotionPlayer } from '@/app/controller/motion/player';
import type { RobotSession } from '@/app/robots/session';
import { type Parts, built, halves } from '../../../support/built';
import { pack } from '../../../support/pack';

/** The motions, and how far the joint that turns most of these goes in one. */
function playing(s: RobotSession) {
  const player = new MotionPlayer(), { arm, base } = halves(s);
  player.load(s, s.home);
  const reach = (id: string, joints: number[]) => {
    const clip = player.presets.find((p) => p.id === id)!.build(s, s.home, 1), poses = Array.from({ length: 60 }, (_, k) => clip.at((k * clip.period) / 60));
    return Math.max(...joints.map((i) => Math.max(...poses.map((q) => Math.abs(q[i] - poses[0][i])))));
  };
  return { ids: player.presets.map((p) => p.id), arm: (id: string) => reach(id, arm), base: (id: string) => reach(id, base) };
}

describe.skipIf(!pack)('motions of a robot built from parts', () => {
  describe.each<[Parts, string[]]>([[['armor-husky', 'ur5e', 'parallel'], ['drive']], [['armor-spot', 'armor-unitree-z1', 'parallel'], ['trot', 'walk', 'bob']]])('%s', (parts, driven) => {
    let s: RobotSession;
    beforeAll(async () => void (s = await built(...parts)));
    afterAll(() => s.dispose());

    it('keeps the arm still in those of the base', () => {
      const { ids, arm, base } = playing(s);
      expect(ids.slice(0, driven.length)).toEqual(driven);
      for (const id of driven) {
        expect(arm(id)).toBeCloseTo(0, 12);
        expect(base(id)).toBeGreaterThan(0.1);
      }
    });

    it('keeps the base still in those of the arm', () => {
      const { ids, arm, base } = playing(s);
      for (const id of ['circle', 'eight', 'wave-joints']) {
        expect(ids).toContain(id);
        expect(base(id)).toBeCloseTo(0, 9);
        expect(arm(id)).toBeGreaterThan(0.1);
      }
    });
  });

  it('leaves out what its base is known not to do', async () => {
    const s = await built('armor-deeprobotics-m20', 'armor-agilex-piper', null);
    expect(playing(s).ids.slice(0, 2)).toEqual(['trot', 'bob']);
    s.dispose();
  });

  it('has one for both at once on wheels', async () => {
    const s = await built('armor-husky', 'ur5e', 'parallel'), { arm, base } = playing(s);
    expect(arm('drive-reach')).toBeCloseTo(arm('circle'), 6);
    expect(base('drive-reach')).toBeGreaterThan(1);
    s.dispose();
  });
});
