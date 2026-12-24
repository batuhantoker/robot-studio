/** What a study of the reach covers: on a robot built from parts, the arm and not what carries it. */
import { expect, it } from 'vitest';
import { runStudy } from '@/app/controller/workspace/study';
import { built, fromLibrary } from '../../../support/built';
import { pack } from '../../../support/pack';

it.skipIf(!pack)('samples the arm of a built robot alone, and every limb of any other', async () => {
  const s = await built('armor-husky', 'ur5e', 'parallel'), husky = await fromLibrary('armor-husky');
  const all = runStudy(s, 600)!, arm = runStudy(s, 600, s.defaultFocus)!;
  expect(all.limbs).toBe(1);
  expect(all.summary).toEqual(arm.summary);
  expect(runStudy(s, 600, 0)!.summary.reachMax).toBeLessThan(all.summary.reachMax);
  expect(runStudy(husky, 600)!.limbs).toBe(4);
  [s, husky].forEach((x) => x.dispose());
});
