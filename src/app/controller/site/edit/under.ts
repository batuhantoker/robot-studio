/** What a client pixel shows: the nearest thing or robot, goods never. */
import { itemOn } from '../../../../core/site/run/shape';
import type { Studio } from '../../studio/studio';

export interface Under {
  id: string;
  robot: boolean;
  /** How high on it (m). */
  height: number;
}

export function underPixel({ viewport, site }: Pick<Studio, 'viewport' | 'site'>, x: number, y: number, robots = true): Under | null {
  const { from, dir } = viewport.aim.ray(x, y), item = itemOn(site.plant, from, dir), robot = robots ? viewport.robotHit(x, y) : null, metres = Math.hypot(...dir);
  if (robot && (!item || robot.d < item.t * metres)) return { id: robot.key, robot: true, height: Math.max(0, from[2] + (robot.d / metres) * dir[2]) };
  return item && { id: item.id, robot: false, height: Math.max(0, from[2] + item.t * dir[2]) };
}
