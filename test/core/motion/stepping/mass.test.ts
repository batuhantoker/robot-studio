import { describe, expect, it } from 'vitest';
import { massModel } from '@/core/motion/stepping/mass';
import { biped } from './biped';

describe('the whole robot\'s centre of mass', () => {
  it('counts a body once, from the chain that really moves it', () => {
    const { robot, q0 } = biped();
    const com = massModel(robot);
    const q = [...q0];
    const before = com(q);
    q[robot.joints.findIndex((j) => j.name === 'left_knee')] = 1.5;
    const after = com(q);
    expect(after[0]).not.toBeCloseTo(before[0], 3);
    expect(after[1]).toBeCloseTo(before[1], 9);
  });
});
