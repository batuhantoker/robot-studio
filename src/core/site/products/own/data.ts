/** A product of a stage's own, as it is kept with the stage and written down in a file. */
import type { Vec3 } from '../../../math/linear/vec';
import type { ColourId } from '../colours';
import type { ProductData } from '../made/data';

/** One like a ready-made one, but larger, smaller, in other colors or by another name. */
export interface LikeData {
  like: string;
  name?: string;
  one?: string;
  many?: string;
  /** How long, wide and high it is as a whole (m). */
  size?: Vec3;
  colors?: readonly ColourId[];
}

/** One made up of parts can be drawn out as well, whatever these add up to. */
export type OwnData = LikeData | (ProductData & { size?: Vec3 });

export const isLike = (data: OwnData): data is LikeData => 'like' in data;

/** All that a stage builds beside the ready-made ones, by their ids. */
export type Owns = Readonly<Record<string, OwnData>>;
