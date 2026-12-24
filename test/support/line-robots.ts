/** Robots that are points on a line, and what they run into: for checks that need no real robot. */
import type { Placed } from '@/app/collision/stage';
import type { RobotSession } from '@/app/robots/session';
import type { Stop } from '@/app/state/types';
import { identityTransform } from '@/core/math/linear/transform';

/** Points on a line that touch within 0.1 of each other, and touch themselves past `wall`. */
export const robot = (wall = Infinity) => ({
  joints: [{ name: 'j', type: 'slide', limits: [-10, 10] }],
  collision: { hit: (q: number[]) => (q[0] > wall ? { a: 'link', b: 'floor' } : null) },
}) as unknown as RobotSession;

export const stand = (key: string, session: RobotSession, x: number, extra: Partial<Placed> = {}): Placed =>
  ({ key, session, q: [x], body: null, running: true, at: identityTransform(), ...extra });

/** Two robots that met, and one that ran into the floor. */
export const met = (a: string, b: string): Stop => ({ robots: [a, b], contact: { a: 'hand', b: 'arm' } });
export const hitFloor = (key: string): Stop => ({ robots: [key], contact: { a: 'link', b: 'floor' } });
