/** What a robot on the ground is driven on. */
import { expect, it } from 'vitest';
import { pilot } from '../../../../support/pilot';

it('has the same wheels wherever the robot is drawn when they are chosen', () => {
  const { p, s, viewport } = pilot('skid', null), { ground } = p['pilots'], drive = () => ground['rig']!.drive;
  const standing = drive();
  // Legs leave it off its resting height, and maybe leaning.
  viewport.overlay.position.z = 0.1;
  viewport.overlay.rotation.y = 0.3;
  ground.choose('wheels');
  ground.enter(s);
  expect(drive()).not.toBe(standing);
  expect(drive()).toEqual(standing);
});
