/** What a car rides on from one end of the line to the other: a frame of two runners with four posts, which stays under it. */
import type { GoodKind } from '../../goods';
import { CAR, STEPS, boxOf, massOf } from './steps';

/** Its length, how far apart the middles of its runners are, their profile, how high the posts on them are and where, and what it weighs (m, kg). */
export const SKID = { long: 4.4, apart: 0.9, runner: { wide: 0.05, high: 0.1 }, posts: { high: 0.15, wide: 0.08, at: [0.95, -0.95] }, mass: 120 } as const;
/** So high over its underside the car's own z is 0 (m). */
export const BODY = SKID.runner.high + SKID.posts.high;

/** A car on its skid, as a good among others. */
export const RIDING: GoodKind = { label: 'Car', size: [SKID.long, CAR.size[1], BODY + boxOf(STEPS).high[2]], mass: SKID.mass + CAR.mass };

/** With what is on it so far (kg). */
export const weighs = (done: readonly string[]): number => SKID.mass + massOf(done);
