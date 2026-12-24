/** Pilot hemmed in by another robot: it uses the room there is, and always finds a way to stop and to leave. */
import { describe, expect, it } from 'vitest';
import { FAR, FOOT, FRAME, pilot, plate, wall } from '../../../../support/pilot';

describe('Pilot with another robot in the way', () => {
  for (const kind of ['legs', 'skid', 'steered'] as const) {
    it(`still moves where the room is tighter than the gap it keeps (${kind})`, () => {
      // 2 cm ahead of its nose, or of a knee it lifts, and 2 cm behind its tail.
      const front = kind === 'legs' ? 0.425 : 0.32;
      for (const dt of [FRAME, 0.25]) {
        const { p, hold } = pilot(kind, (v) => v[0] >= front || v[0] <= -0.32);
        for (const [key, way] of [['KeyW', 1], ['KeyS', -1], ['KeyW', 1]] as const) {
          const { x } = p.pose;
          expect(hold(key, 1, dt)).toBe(true);
          expect(way * (p.pose.x - x)).toBeGreaterThan(0.005);
          const { pose } = p;
          hold(key, 1, dt);
          expect(p.pose).toEqual(pose);
        }
      }
    });
  }

  it('goes only where it also fits at rest and with either foot up, so it can stop there and leave again', () => {
    const { stances } = pilot('legs', null);
    expect(stances).toHaveLength(3);
    for (const stance of stances) {
      const { p, s, hold } = pilot('legs', wall(100));
      s.neighbours = (q, drive) => (drive!.x > 0.5 && q.every((v, i) => Math.abs(v - stance[i]) < 1e-9) ? [FOOT] : []);
      hold('KeyW', 8);
      const { x } = p.pose;
      expect(x).toBeGreaterThan(0.4);
      expect(x).toBeLessThanOrEqual(0.5);
      expect(p.blockedBy).toBe('foot ↔ UR5e · wrist_2');
      hold('KeyS', 3);
      expect(p.pose.x).toBeLessThan(x - 0.2);
    }
  });

  it('backs off from where it stands too close to lift a knee', () => {
    const { p, stances, hold, touches } = pilot('legs', wall(FAR), { start: { x: FAR - 0.386, y: 0, yaw: 0 } });
    const [rest, ...lifted] = stances;
    expect(touches(rest, p.pose)).toBe(false);
    expect(lifted.every((q) => touches(q, p.pose))).toBe(true);
    expect(hold('KeyS', 3)).toBe(true);
    expect(p.pose.x).toBeLessThan(FAR - 0.6);
  });

  it('drives off where there is no room to turn a front wheel', () => {
    // A post a hair ahead of the left one, which swings forward as it steers right.
    const { p, hold } = pilot('steered', (v) => Math.hypot(v[0] - 0.2705, v[1] - 0.21) < 0.02);
    expect(hold('KeyS KeyD', 3)).toBe(true);
    expect(p.pose.x).toBeLessThan(-0.3);
  });

  it('puts its feet down wherever it is stopped', () => {
    for (const dt of [FRAME, 0.05, 0.25]) for (const x of [0.6, 0.65, 0.7, 0.75, 0.8]) for (const keys of ['KeyW', 'KeyW ShiftLeft']) {
      const { p, q, ready, hold } = pilot('legs', plate(x, 0.04));
      expect(hold(keys, 6, dt)).toBe(true);
      expect(p.blockedBy).not.toBeNull();
      q().forEach((v, i) => expect(v).toBeCloseTo(ready[i], 1));
    }
  });

  it('stays as it is when nothing at all is clear, and goes on from there', () => {
    const { p, s, q, hold } = pilot('legs', wall(100));
    hold('KeyW', 1.1);
    const [joints, pose] = [[...q()], { ...p.pose }];
    const same = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
    s.neighbours = (now, at) => (same(now, joints) && same(Object.values(at!), Object.values(pose)) ? [] : [FOOT]);
    for (const keys of ['KeyW', 'KeyS', '']) hold(keys, 0.3);
    expect(q()).toEqual(joints);
    expect(p.pose).toEqual(pose);
    s.neighbours = () => [];
    hold('KeyW', FRAME);
    expect(Math.max(...q().map((v, i) => Math.abs(v - joints[i])))).toBeLessThan(0.15);
    hold('KeyW', 1);
    expect(p.pose.x).toBeGreaterThan(pose.x + 0.1);
  });

  for (const kind of ['legs', 'skid'] as const) for (const key of ['KeyW', 'KeyS']) {
    it(`scrapes past a robot that has moved up against its side (${kind}, ${key})`, () => {
      // A knee between two points of its side: a centimetre either way, and one of them is in it.
      const { p, hold } = pilot(kind, (v) => Math.hypot(v[0] - 0.025, v[1] - 0.165) < 0.02);
      expect(hold(key, 8)).toBe(true);
      expect(Math.abs(p.pose.x)).toBeGreaterThan(0.5);
      expect(Math.abs(p.pose.y)).toBeLessThan(0.01);
    });
  }
});
