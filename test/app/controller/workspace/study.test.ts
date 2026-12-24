/** What a study of the reach covers: on a robot built from parts, the arm and not what carries it. */
import { describe, expect, it } from 'vitest';
import { runStudy } from '@/app/controller/workspace/study';
import { type Parts, built, fromLibrary } from '../../../support/built';
import { pack } from '../../../support/pack';

describe.skipIf(!pack)('the workspace of a robot built from parts', () => {
  it('is its arm’s, where any other robot has every limb’s', async () => {
    const s = await built('armor-husky', 'ur5e', 'parallel'), husky = await fromLibrary('armor-husky');
    const all = runStudy(s, 600)!, arm = runStudy(s, 600, s.defaultFocus)!;
    expect(all.limbs).toBe(1);
    expect(all.summary).toEqual(arm.summary);
    expect(runStudy(s, 600, 0)!.summary.reachMax).toBeLessThan(all.summary.reachMax);
    expect(runStudy(husky, 600)!.limbs).toBe(4);
    [s, husky].forEach((x) => x.dispose());
  });

  it.each<Parts>([['armor-unitree-b2', 'ur5e', 'parallel'], ['armor-spot', 'so101', null]])('on %s, is as large and as far from its foot as that of the %s alone', async (base, arm, tool) => {
    const s = await built(base, arm, tool), alone = await fromLibrary(arm, tool);
    const { mounted, summary } = runStudy(s, 2500)!, own = runStudy(alone, 2500)!;
    expect([mounted, own.mounted]).toEqual([true, false]);
    expect(summary.reachMin).toBeCloseTo(own.summary.reachMin, 4);
    expect(summary.reachMax).toBeCloseTo(own.summary.reachMax, 4);
    // The grid the volume is counted in lies elsewhere on the arm.
    expect(Math.abs(summary.volume / own.summary.volume - 1)).toBeLessThan(0.1);
    [s, alone].forEach((x) => x.dispose());
  });
});
