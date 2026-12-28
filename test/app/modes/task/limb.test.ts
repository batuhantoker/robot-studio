/** Which arm of a robot a job is done with. */
import { describe, expect, it } from 'vitest';
import { limbOf, toolLimb } from '@/app/modes/task/limb';
import { fromLibrary } from '../../../support/built';
import { pack } from '../../../support/pack';

describe.skipIf(!pack)('the arm for a job', () => {
  it('is the one with a gripper, unless another tool is asked for', async () => {
    const sands = await fromLibrary('armor-doosan-m1013', 'sander'), holds = await fromLibrary('armor-doosan-m1013', 'parallel');
    expect([toolLimb(sands, 0), toolLimb(sands, 0, (r) => !!r.run?.foot)]).toEqual([null, 0]);
    expect([toolLimb(holds, 0), toolLimb(holds, 0, (r) => !!r.run?.foot)]).toEqual([0, null]);
    for (const s of [sands, holds]) s.dispose();
  });

  it('has its own joints, and says how the whole robot stands with them', async () => {
    const s = await fromLibrary('armor-doosan-m1013', 'sander'), { chain, home, expand } = limbOf(s, 0), { index } = s.limbs[0];
    expect([chain.joints.length, home.length]).toEqual([index.length, index.length]);
    const q = expand!(home.map((v) => v + 0.1));
    expect(index.map((i) => q[i])).toEqual(home.map((v) => v + 0.1));
    expect(q).toHaveLength(s.home.length);
    s.dispose();
  });
});
