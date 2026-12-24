/** Pose changes that stop at a contact, whether with the robot itself, the floor or another robot. */
import { describe, expect, it } from 'vitest';
import { jog, randomFree } from '@/app/collision/jog';
import type { RobotSession } from '@/app/robots/session';
import { robot } from '../../support/line-robots';

describe('jogging near another robot', () => {
  const near = (wall: number, other: number): RobotSession =>
    ({ ...robot(wall), neighbours: (q: number[]) => (q[0] > other ? [{ a: 'hand', b: 'UR5e · arm', robot: 'r2' }] : []) });

  it('stops at whichever comes first', () => {
    expect(jog(near(0.5, 0.2), [0], [1])).toMatchObject({ contact: 'hand ↔ UR5e · arm' });
    expect(jog(near(0.5, 0.2), [0], [1]).q[0]).toBeCloseTo(0.2, 4);
    expect(jog(near(0.2, 0.5), [0], [1])).toMatchObject({ contact: 'link ↔ floor' });
  });

  it('gets a robot out of one contact without letting it into the other', () => {
    const r = jog(near(0.5, -1), [0], [1]);
    expect(r.contact).toBe('link ↔ floor');
    expect(r.q[0]).toBeCloseTo(0.5, 4);
  });

  it('keeps clear of a third robot while it touches another', () => {
    const touch = (robot: string) => ({ a: 'hand', b: `${robot} · arm`, robot });
    const r = jog({ ...robot(), neighbours: (q: number[]) => [touch('r2'), ...(q[0] > 0.4 ? [touch('r3')] : [])] }, [0], [1]);
    expect(r.contact).toBe('hand ↔ r3 · arm');
    expect(r.q[0]).toBeCloseTo(0.4, 4);
  });

  it('leaves a hair of air to a robot it touches already, and comes away freely', () => {
    const s = { ...robot(), neighbours: (q: number[]) => (q[0] > -0.002 ? [{ a: 'hand', b: 'r2 · arm', robot: 'r2', dist: -q[0] }] : []) };
    const r = jog(s, [-0.0012], [1]);
    expect(r.contact).toBe('hand ↔ r2 · arm');
    expect(r.q[0]).toBeCloseTo(-0.0005, 5);
    expect(jog(s, r.q, [1]).q[0]).toBeCloseTo(r.q[0], 6);
    expect(jog(s, r.q, [-1])).toEqual({ q: [-1], contact: null });
  });

  it('draws random poses clear of the others', () => {
    const draws = [0.9, 0.6, 0.1];
    expect(randomFree(near(5, 0.2), [0], () => [draws.shift()!])).toEqual({ q: [0.1], contact: null });
  });
});
