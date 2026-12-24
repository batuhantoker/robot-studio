/** An arm that a robot carries may slide along what it touches and part from it, but never go deeper. */
import { describe, expect, it } from 'vitest';
import { Guard } from '@/app/controller/pilot/ground/guard';
import type { RobotSession } from '@/app/robots/session';

/** One joint that slides (m), into a deck at 1 once it is more than 1 mm deep. */
function sliding(neighbours?: RobotSession['neighbours']): RobotSession {
  const opts = { tol: 0.001 };
  return {
    joints: [{ type: 'slide', limits: [-5, 5] }], neighbours,
    collision: { opts, hit: ([x]: number[]) => (x - 1 > opts.tol ? { a: 'gripper', b: 'deck' } : null) },
  } as unknown as RobotSession;
}

describe('the arm of a robot that drives', () => {
  it('goes as far as there is room, and says what is in the way', () => {
    const s = sliding(), guard = new Guard();
    guard.enter(s, [0]);
    const { q, contact } = guard.jog(s, [0.95], [1.05]);
    expect(q[0]).toBeGreaterThan(0.99);
    expect(q[0]).toBeLessThanOrEqual(1.001);
    expect(contact).toBe('gripper ↔ deck');
    expect(guard.jog(s, q, [0.9])).toEqual({ q: [0.9], contact: null });
  });

  it('gets out of what it stood in when it was taken up, and not back in', () => {
    const s = sliding(), guard = new Guard();
    guard.enter(s, [1.01]);
    expect(guard.clear(s, [1.01])).toBe(true);
    expect(guard.jog(s, [1.01], [1.05]).q[0]).toBeLessThan(1.0175);
    expect(guard.jog(s, [1.01], [1.005])).toEqual({ q: [1.005], contact: null });
    expect(guard.jog(s, [1.005], [1.05]).q[0]).toBeLessThan(1.0055);
    guard.jog(s, [1.005], [0.99]);
    expect(guard.jog(s, [0.99], [1.01]).q[0]).toBeLessThanOrEqual(1.001);
    expect(s.collision!.opts.tol).toBe(0.001);
  });

  it('stops for another robot', () => {
    const s = sliding(([x]) => (x > 0.5 ? [{ a: 'gripper', b: 'UR5e · elbow', robot: 'r2' }] : [])), guard = new Guard();
    guard.enter(s, [0.4]);
    const { q, contact } = guard.jog(s, [0.45], [0.55]);
    expect(q[0]).toBeLessThanOrEqual(0.5);
    expect(contact).toBe('gripper ↔ UR5e · elbow');
  });

  it('lets legs come a little nearer to it than it may go itself', () => {
    const s = sliding(), guard = new Guard();
    guard.enter(s, [0]);
    expect(guard.clear(s, [1.0015])).toBe(false);
    expect(guard.pressed(s, [1.0015])).toBeNull();
    expect(guard.pressed(s, [1.003])).toMatchObject({ a: 'gripper' });
  });
});
