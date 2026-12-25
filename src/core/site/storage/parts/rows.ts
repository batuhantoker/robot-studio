/** Goods side by side on a flat board, with room for a hand between them. */
import { uniform } from '../../../math/random/rng';
import { out } from '../../frames';
import type { Good } from '../../goods';
import type { Solid } from '../../kind';
import { topOf } from '../../solids';
import type { Pose } from '../../types';

/** Room between them; fingers go down beside small ones (m). */
const HAND = 0.04, FINGERS = 0.08, SMALL = 0.15;
/** How far off its place one stands (m, rad). */
const BY = 0.005, TURN = 0.03;

/** The places on a board, those furthest from the front first. They stand the way more of them fit. */
export function rowsOn(board: Solid, { size: [l, w] }: Pick<Good, 'size'>, next: () => number): Pose[] {
  const gap = l < SMALL ? FINGERS : HAND, [deep, wide] = board.size;
  const [straight, across] = [[l, w, 0], [w, l, Math.PI / 2]].map(([a, b, yaw]) => ({ a, b, yaw, nx: Math.floor((deep + gap) / (a + gap) + 1e-6), ny: Math.floor((wide + gap) / (b + gap) + 1e-6) }));
  const { a, b, yaw, nx, ny } = across.nx * across.ny > straight.nx * straight.ny ? across : straight, dx = Math.min(deep / nx, a + 2 * gap), dy = Math.min(wide / ny, b + 2 * gap);
  return Array.from({ length: Math.max(0, nx * ny) }, (_, k) => {
    const x = (Math.floor(k / ny) - (nx - 1) / 2) * dx + uniform(next, -BY, BY), y = ((k % ny) - (ny - 1) / 2) * dy + uniform(next, -BY, BY);
    return { ...out(board.at, { x, y, yaw: yaw + uniform(next, -TURN, TURN) }), z: topOf(board) };
  });
}
