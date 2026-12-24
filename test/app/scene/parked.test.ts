/** What a robot takes up again when it comes back into control. */
import { describe, expect, it } from 'vitest';
import { byHand, freshRobot, resumed } from '@/app/scene/parked';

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
});
