/** What a robot takes up again when it comes back into control. */
import { describe, expect, it } from 'vitest';
import { acting, byHand, freshRobot, park, resumed } from '@/app/stage/others/parked';
import type { StudioState } from '@/app/state/types';

describe('scene state', () => {
  it('drops the pins of an earlier IK visit, unless IK is still the tool in use', () => {
    const pinned = { ...freshRobot(), mode: 'ik' as const, targets: [[0.3, 0, 0.4] as [number, number, number]] };
    expect(resumed(pinned, 'ik')).toEqual(pinned);
    expect(resumed(pinned, 'pose')).toMatchObject({ mode: 'pose', targets: [] });
  });

  it('holds a robot that held its pose, though the last one was simulated', () => {
    expect(resumed({ ...freshRobot(), q: [1] }, 'physics').mode).toBe('pose');
    expect(resumed({ ...freshRobot(), q: [1], mode: 'physics' }, 'ik').mode).toBe('ik');
  });

  it('comes back to no stop, which would pull the robot to it', () => {
    expect(resumed({ ...freshRobot(), q: [1], mode: 'trajectory', selectedStop: 1 }, 'pose')).toMatchObject({ mode: 'trajectory', selectedStop: null });
  });

  it('stays with the stage builder, whichever robot is taken and however it is posed', () => {
    expect(resumed({ ...freshRobot(), q: [1], mode: 'motion' }, 'stage').mode).toBe('stage');
    expect(resumed({ ...freshRobot(), q: [1], mode: 'stage' }, 'pose').mode).toBe('pose');
    expect([byHand('stage'), byHand('workspace'), byHand('trajectory')]).toEqual(['stage', 'workspace', 'pose']);
  });

  it('goes on in the stage builder with a path or a motion, in control or not', () => {
    for (const mode of ['trajectory', 'motion'] as const) {
      const taken = resumed({ ...freshRobot(), q: [1], mode }, 'stage'), s = { ...taken, activeId: 'a', fieldsOf: 'a' } as StudioState;
      expect([taken.mode, taken.doing, acting(s), park(s).mode]).toEqual(['stage', mode, mode, mode]);
      expect(resumed(park(s), 'pose')).toMatchObject({ mode, doing: undefined });
    }
    for (const left of [null, freshRobot(), { ...freshRobot(), mode: 'motion' as const }, { ...freshRobot(), q: [1], mode: 'physics' as const }]) {
      const taken = resumed(left, 'stage');
      expect([taken.doing, acting(taken as StudioState)]).toEqual([null, 'stage']);
    }
    // What was said for the stage builder means nothing in another mode.
    expect(acting({ mode: 'pose', doing: 'motion' })).toBe('pose');
  });
});
