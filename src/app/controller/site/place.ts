/** Where on the stage the user is looking, and how to look at all of it. */
import { onFloor } from '../../../core/site/edit/place';
import type { Spot } from '../../../core/site/types';
import type { Studio } from '../studio/studio';

/** Where the middle of the view meets the floor, else where the robot in control stands. */
export function viewCentre({ viewport }: Pick<Studio, 'viewport'>): Spot {
  const { left, top, width, height } = viewport.canvas.getBoundingClientRect();
  const { from, dir } = viewport.aim.ray(left + width / 2, top + height / 2), { x, y } = viewport.placement;
  return { ...(onFloor(from, dir, 40) ?? { x, y }), yaw: 0 };
}

/** Floor shown around the robot while little stands there (m). */
const ROOM = 2.2;

/** Bring the whole stage into view. */
export function viewSite({ viewport }: Pick<Studio, 'viewport'>): void {
  viewport.fitBox(viewport.site.box(viewport.placement, ROOM));
}
