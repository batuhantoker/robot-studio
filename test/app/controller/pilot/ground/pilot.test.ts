/** What a robot on the ground is driven on. */
import { describe, expect, it } from 'vitest';
import { FAR, pilot, wall } from '../../../../support/pilot';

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

describe('On mecanum wheels', () => {
  it('goes to either side without turning, the wheels of a side against each other', () => {
    const { p, q, hold } = pilot('mecanum', null);
    expect(p.sideways()).toBe(true);
    hold('KeyQ', 2);
    expect(p.pose.y).toBeGreaterThan(0.5);
    expect([p.pose.x, p.pose.yaw]).toEqual([0, 0]);
    const [frontLeft, frontRight, rearLeft, rearRight] = q();
    expect(frontLeft).toBeLessThan(-1);
    expect([frontRight, rearLeft, rearRight]).toEqual([-frontLeft, -frontLeft, frontLeft]);
    hold('KeyE', 6);
    expect(p.pose.y).toBeLessThan(-0.5);
  });

  it('drives no faster askew than straight on', () => {
    const straight = pilot('mecanum', null), askew = pilot('mecanum', null);
    straight.hold('KeyW', 2);
    askew.hold('KeyW KeyQ', 2);
    expect(askew.p.cmd.forward + askew.p.cmd.lateral).toBeCloseTo(straight.p.cmd.forward, 9);
  });

  it('stops beside what stands there', () => {
    const { p, hold } = pilot('mecanum', ([, y]) => wall(FAR)([y, 0, 0]));
    expect(hold('KeyQ', 12)).toBe(true);
    expect(p.blockedBy).toBe('foot ↔ UR5e · wrist_2');
    expect(p.speed()).toBe(0);
  });

  it('leaves Q and E alone on wheels that only roll', () => {
    const { p, hold } = pilot('skid', null);
    expect(p.sideways()).toBe(false);
    hold('KeyQ', 2);
    expect(p.pose).toEqual({ x: 0, y: 0, yaw: 0 });
  });
});
