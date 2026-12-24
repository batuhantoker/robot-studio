/** Robots whose model calls an endless joint limited, to the largest number there is. */
import { expect, it } from 'vitest';
import { runStudy } from '@/app/controller/workspace/study';
import { fromLibrary } from '../../../support/built';
import { pack } from '../../../support/pack';

it.skipIf(!pack).each(['armor-perseverance', 'armor-ingenuity'])('%s has a workspace', async (id) => {
  const s = await fromLibrary(id);
  expect(s.joints.every((j) => Number.isFinite(j.limits[1] - j.limits[0]))).toBe(true);
  const study = runStudy(s, 600)!;
  expect(study.samples.points.flat().every(Number.isFinite)).toBe(true);
  expect(study.shell.positions.length).toBeGreaterThan(0);
  s.dispose();
});
