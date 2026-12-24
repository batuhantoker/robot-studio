/** What the rest of the studio asks of Pilot. */
import { expect, it } from 'vitest';
import { pilot } from '../../../support/pilot';

it('looks out with the camera on the robot, not behind it', () => {
  const { p } = pilot('legs', null);
  expect(p.lookingOut).toBe(false);
  p.toggleCamera();
  expect(p.lookingOut).toBe(true);
});
