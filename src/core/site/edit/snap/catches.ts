/** What something catches on while it is dragged. The first in reach wins: an end, a wall, edges and middles, the grid. */
import type { Standing } from '../../solids';
import type { Pose, Site, Spot } from '../../types';

/** Robots as they stand, by their key: they can be dragged, and edges catch on them, like items. */
export type Robots = ReadonlyMap<string, Standing>;

/** How far things catch (m), worked out from the screen by the caller. With 0 for both nothing does, and places are to 1 cm. */
export interface Reach {
  ends: number;
  edges: number;
}

/** Between two points on the floor. */
export interface Stretch {
  from: [number, number];
  to: [number, number];
}

/** What it caught on, for whoever draws it. */
export type Hold =
  /** The joint, and the item joined. */
  | { by: 'end'; at: Pose; with: string }
  /** The hall or fence, and where the thing stands in it. */
  | { by: 'wall'; in: string; at?: Spot }
  /** A line for each direction that lines up, how far the nearest of those neighbours is, where that is worth saying, and where the first of the things stands. */
  | { by: 'edge'; lines: Stretch[]; gap?: Stretch & { metres: number }; at?: Spot };

/** What has caught stays until something else is so much nearer (m), so that a hand that isn't quite still doesn't make it jump: about 3 px on the screen, and 5 cm at least. */
export const staysFor = ({ ends, edges }: Reach): number => Math.max(0.05, ends / 10, edges / 2.5);

/** Whether it held on to this end a moment ago. */
export const heldAt = (was: Hold | null | undefined, { x, y }: { x: number; y: number }): boolean => was?.by === 'end' && was.at.x === x && was.at.y === y;

export interface Dragged {
  site: Site;
  hold: Hold | null;
}
