/** Lines that go over the car from left to right, and the edges of its windows. */
import type { Vec3 } from '../../../../math/linear/vec';
import { type Stretch, above, behind, flank, nose, stretch } from '../body/path';
import { CORNERS } from './side';

const mirror = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
/** From its left end over the points to the middle, and on as its own mirror. */
const over = (...half: readonly Vec3[]): Stretch => stretch(...half, ...half.slice(0, -1).reverse().map(mirror));

export const ACROSS = {
  /** The front edge of the roof, and the foot of the windscreen. */
  header: over(CORNERS.top, above(0.256, 0.3), above(0.284, 0)),
  foot: over(CORNERS.screen, above(0.905, 0.42), above(0.952, 0)),
  /** The rear edge of the bonnet, and its front one between the lamps. */
  cowl: over(CORNERS.cowl, above(0.978, 0.42), above(1.022, 0)),
  lip: over(CORNERS.eye, nose(12, 0.602), nose(0, 0.602)),
  /** The tailgate: above at the roof, under its window, and below. */
  back: over(CORNERS.back, above(-1.478, 0.28), above(-1.483, 0)),
  belt: over(CORNERS.hip, behind(0.6, 0.847), behind(0.3, 0.842), behind(0, 0.84)),
  sole: over(CORNERS.below, behind(0.612, 0.514), behind(0.575, 0.498), behind(0.5, 0.494), behind(0.25, 0.493), behind(0, 0.493)),
} satisfies Record<string, Stretch>;

const front = { tip: flank(0.652, 0.813), top: flank(-0.16, 1.131), low: flank(-0.106, 0.822) }, rear = { low: flank(-0.194, 0.823), top: flank(-0.249, 1.133), back: flank(-1.09, 1.104), end: flank(-1.187, 0.868) };
export const WINDOWS = {
  /** In the front door: over it from its tip to the post, down along that, and its lower edge back. */
  front: { over: stretch(front.tip, flank(0.565, 0.888), flank(0.42, 0.985), flank(0.24, 1.07), flank(0.06, 1.113), front.top), post: stretch(front.top, flank(-0.13, 0.99), front.low), under: stretch(front.low, flank(0.27, 0.814), front.tip) },
  /** In the rear door: up along the post, over it, down behind, and its lower edge. */
  rear: { post: stretch(rear.low, flank(-0.219, 0.985), rear.top), over: stretch(rear.top, flank(-0.5, 1.138), flank(-0.85, 1.13), rear.back), behind: stretch(rear.back, flank(-1.166, 1.052), flank(-1.198, 0.968), rear.end), under: stretch(rear.end, flank(-0.7, 0.844), rear.low) },
  /** In the tailgate, from its lower left corner up, over and down again. */
  back: { side: stretch(behind(0.606, 0.888), behind(0.566, 0.985), behind(0.5, 1.118)), over: over(behind(0.5, 1.118), behind(0.25, 1.137), behind(0, 1.142)), under: over(behind(0.606, 0.888), behind(0.3, 0.872), behind(0, 0.868)) },
};
