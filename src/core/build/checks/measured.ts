/** What a search on a robot found, kept with the robot it was for: it says nothing about any other. */
import { recipeText } from '../link';
import type { RobotBuild } from '../recipe';
import type { Measured } from './types';

export interface Kept {
  of: string;
  found: Measured;
}

/** What it is meant to lift changes nothing about where it reaches. */
const robot = (b: RobotBuild): string => recipeText({ ...b, load: 1 });

export const kept = (b: RobotBuild, found: Measured): Kept => ({ of: robot(b), found });

/** What was found on the robot of this recipe; null when it was on another one, and the tables have to do. */
export const measuredOn = (b: RobotBuild, last: Kept | null): Measured | null => (last?.of === robot(b) ? last.found : null);
