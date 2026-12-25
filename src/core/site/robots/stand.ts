/** The steel stand of an arm that works higher than the floor: how large it is, and what others run into. */
import type { Solid } from '../kind';

/** Where an arm is bolted on, in its own frame, and how wide its foot is there (m). */
export interface Foot {
  x: number;
  y: number;
  wide: number;
}

/** Its plates: how thick they are, and how far past the arm's foot they are above and on the floor; and its post, as a share of that foot (m). */
export const STAND = { thick: 0.02, top: 0.03, floor: 0.14, post: 0.68 };

/** So far below the arm's own foot it ends for others: what is bolted together doesn't touch (m). */
const CLEAR = 0.03;

/** In the arm's own frame, from the floor up. */
export function standSolids({ x, y, wide }: Foot, high: number): Solid[] {
  const block = (w: number, h: number): Solid => ({ part: 'stand', shape: 'box', at: { x, y, z: 0, yaw: 0 }, size: [w, w, h] });
  return high > CLEAR ? [block(wide + 2 * STAND.floor, STAND.thick), block(wide, high - CLEAR)] : [];
}
