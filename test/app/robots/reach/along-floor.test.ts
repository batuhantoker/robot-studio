/** How far arms reach that stay in their place. */
import { expect, it } from 'vitest';
import { armReach } from '@/app/robots/reach/along-floor';
import { openStudio } from '../../../support/studio';

it('is about what the maker says and the tool, and nothing for a robot that goes about', async () => {
  const { studio } = await openStudio('ur5e'), far = armReach(studio.session!)!;
  expect(far).toBeGreaterThan(0.85);
  expect(far).toBeLessThan(1.2);
  expect(armReach({ ...studio.session!, base: 'mobile' })).toBeUndefined();
});
