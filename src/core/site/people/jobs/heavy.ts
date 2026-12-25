/** How fast people walk with something in their hands. */
import type { Good } from '../../goods';

/** From this weight on (kg) they walk at a part of their pace, and never faster than that (m/s). */
const HEAVY = 3, SLOWER = 0.8, MOST = 1.05;

export const paceWith = (good: Good | undefined, pace: number): number => (good && good.mass >= HEAVY ? Math.min(MOST, pace * SLOWER) : pace);
