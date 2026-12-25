/** One stroke of the press: down fast, slowly once it touches the block, still under full force, and up again. */
import { STROKE } from './size';

/** How fast the ram comes and goes, and how fast it presses (m/s); what is left when it touches the block (m). */
const FAST = 0.0363, SLOW = 0.0033, LEFT = 0.008;

/** Seconds since it left the top: when it touches the block, and when the tools have met. */
export const TOUCHES = (STROKE - LEFT) / FAST;
export const MEETS = TOUCHES + LEFT / SLOW;
const BACK = STROKE / FAST;
/** The shortest time for a part, with a moment under full force. */
export const LEAST = Math.ceil(MEETS + BACK + 0.5);

/** When it goes up again. */
export const rises = (cycle: number): number => cycle - BACK;

/** How far down it is (m). */
export function downAt(t: number, cycle: number): number {
  if (t <= TOUCHES) return FAST * t;
  if (t <= MEETS) return STROKE - LEFT + SLOW * (t - TOUCHES);
  return Math.max(0, t <= rises(cycle) ? STROKE : STROKE - FAST * (t - rises(cycle)));
}

/** The share of its full force. */
export function forceAt(t: number, cycle: number): number {
  if (t <= TOUCHES || t >= rises(cycle) + 0.3) return 0;
  const on = Math.min(1, (t - TOUCHES) / (MEETS - TOUCHES)), off = Math.max(0, (t - rises(cycle)) / 0.3);
  return (0.35 * on + 0.65 * on ** 4) * (1 - off);
}
