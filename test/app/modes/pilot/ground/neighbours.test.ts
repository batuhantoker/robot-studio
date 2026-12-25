/** Pilot among other robots: it never drives into one, and never gets stuck on one. */
import { describe, expect, it } from 'vitest';
import { FAR, FOOT, FRAME, type Other, pilot, plate, wall } from '../../../../support/pilot';

describe('Pilot with another robot in the way', () => {
  for (const kind of ['legs', 'skid', 'steered'] as const) {
    it(`stops just short of it, stands still there, and says who it is (${kind})`, () => {
      const { p, q, hold, touches } = pilot(kind, wall(FAR));
      expect(p.kind()).toBe(kind === 'legs' ? 'legs' : 'wheels');
      expect(hold('KeyW', 12)).toBe(true);
      expect(p.blockedBy).toBe('foot ↔ UR5e · wrist_2');
      // Half a centimetre on is still clear; a few more would have touched.
      expect(touches(q(), { ...p.pose, x: p.pose.x + 0.005 })).toBe(false);
      expect(touches(q(), { ...p.pose, x: p.pose.x + 0.05 })).toBe(true);
      const [pose, joints] = [{ ...p.pose }, [...q()]];
      hold('KeyW', 1);
      expect(p.pose).toEqual(pose);
      q().forEach((v, i) => expect(v).toBeCloseTo(joints[i], 6));
      expect(p.speed()).toBe(0);
    });

    it(`backs off from it (${kind})`, () => {
      const { p, hold } = pilot(kind, wall(FAR));
      hold('KeyW', 12);
      const { x } = p.pose;
      expect(hold('KeyS', 4)).toBe(true);
      expect(p.pose.x).toBeLessThan(x - 0.2);
    });

    it(`never steps through something thin, however slow the frames (${kind})`, () => {
      for (const dt of [0.05, 0.25]) {
        const { p, hold } = pilot(kind, plate(FAR, 0.04));
        expect(hold('KeyW ShiftLeft', 10, dt)).toBe(true);
        expect(p.pose.x).toBeLessThan(FAR - 0.25);
      }
    });

    it(`can leave when it touches from the start (${kind})`, () => {
      const { p, q, hold, touches } = pilot(kind, wall(FAR), { start: { x: FAR - 0.2, y: 0, yaw: 0 } });
      expect(touches(q(), p.pose)).toBe(true);
      hold('KeyS', 3);
      expect(touches(q(), p.pose)).toBe(false);
      expect(hold('KeyW', 12)).toBe(true);
    });

    it(`pushes no further into one it has settled against, and can leave it (${kind})`, () => {
      const { p, s, hold } = pilot(kind, wall(100), { start: { x: 0.6988, y: 0, yaw: 0 } });
      // Its nose is 0.3 m ahead, 1.2 mm off the other.
      const air = (x: number) => 0.7 - x;
      s.neighbours = (_, at) => (air(at!.x) < 0.002 ? [{ ...FOOT, dist: air(at!.x) }] : []);
      hold('KeyW ShiftLeft', 6);
      expect(air(p.pose.x)).toBeGreaterThan(0.00049);
      expect(p.blockedBy).toBe('foot ↔ UR5e · wrist_2');
      hold('KeyS', 3);
      expect(air(p.pose.x)).toBeGreaterThan(0.2);
    });

    it(`drives as ever when nothing is near (${kind})`, () => {
      const alone = pilot(kind, null), watched = pilot(kind, wall(100));
      for (const { hold } of [alone, watched]) {
        hold('KeyW', 1);
        hold('KeyW KeyA', 1);
        hold('KeyS KeyD', 0.7);
      }
      expect(watched.p.pose).toEqual(alone.p.pose);
      expect(watched.q()).toEqual(alone.q());
      expect(watched.p.blocked).toBe(false);
    });
  }

  for (const kind of ['legs', 'skid'] as const) {
    it(`never swings a corner past a post between two slow frames (${kind})`, () => {
      const post: Other = (v) => Math.hypot(v[0] - 0.1625, v[1] - 0.281) < 0.02;
      for (const yaw of [0, 0.04, 0.08, 0.12, 0.16, 0.2]) {
        const { p, hold } = pilot(kind, post, { start: { x: 0, y: 0, yaw } });
        expect(hold('KeyA ShiftLeft', 8, 0.25)).toBe(true);
        expect(p.pose.yaw).toBeLessThan(0.6);
      }
    });
  }

  it('slides along it and turns away from it', () => {
    const { p, hold } = pilot('legs', wall(FAR));
    hold('KeyW', 12);
    const { x, y, yaw } = p.pose;
    expect(hold('KeyW KeyQ', 2)).toBe(true);
    expect(p.pose.y).toBeGreaterThan(y + 0.05);
    expect(p.pose.x).toBeCloseTo(x, 1);
    hold('KeyS', 0.6);
    expect(hold('KeyA', 2)).toBe(true);
    expect(p.pose.yaw).toBeGreaterThan(yaw + 0.5);
  });

  it('turns the other way at once after a turn was held back', () => {
    // A wall along its right side: its nose would swing into it.
    const { p, hold } = pilot('skid', (v) => v[1] <= -0.18);
    hold('KeyD', 3);
    const { yaw } = p.pose;
    expect(p.blockedBy).not.toBeNull();
    hold('KeyA', 0.25);
    expect(p.pose.yaw).toBeGreaterThan(yaw + 0.02);
  });

  it('looks at the height it will be drawn at, not the one it had', () => {
    // Its body comes down as a leg swings, onto a shelf it would just have cleared.
    const height = (q: number[]) => 0.33 - 0.02 * Math.abs(q[1] - q[4]);
    const { hold } = pilot('legs', (v) => v[0] > 0.5 && v[2] > 0.3 && v[2] < 0.326, { height });
    expect(hold('KeyW', 8)).toBe(true);
  });

  it('asks nothing of a stage it has to itself', () => {
    const { p, s, viewport, looks } = pilot('legs', wall(FAR));
    viewport.bystanderKeys = () => [];
    for (let k = 0; k < 10; k++) p.step(s, FRAME);
    expect(looks()).toBe(0);
  });

  it('calls scenery something, not a robot', () => {
    const { p, s, viewport, hold } = pilot('skid', wall(100));
    viewport.supportBelow = () => s.assembly.floorZ + 0.3;
    hold('KeyW', 0.5);
    expect(p.blocked).toBe(true);
    expect(p.blockedBy).toBeNull();
  });
});
