/** A loose good of a stage's own, as it is kept with the stage and written down in a file. */
import type { Vec3 } from '../../math/linear/vec';
import type { LooseId } from './ready';

/** Like one that comes with the studio, but larger, lighter, in another color or by another name. */
export interface LooseData {
  like: LooseId;
  name?: string;
  one?: string;
  many?: string;
  /** Length, width and height (m), upright as it rides. */
  size?: Vec3;
  /** kg; where that isn't told, as heavy for its size as what it is like. */
  mass?: number;
  /** Whether a magnet holds it. */
  steel?: boolean;
  /** As in '#c9cdd1'. */
  color?: string;
}

/** All that lies loose on a stage beside what comes with the studio, by their ids. */
export type OwnGoods = Readonly<Record<string, LooseData>>;
