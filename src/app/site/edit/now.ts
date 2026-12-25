/** What is going on while a stage is built by hand, for whoever draws it. */
import type { Hold } from '../../../core/site/edit/snap/catches';
import type { Kind } from '../../../core/site/kind';

/** What can be pulled at what is picked: the knob that turns it, an end that is free, a corner, or the middle of a side. */
export type Handle = { by: 'turn' } | { by: 'end'; id: string; grip: number } | { by: 'corner'; id: string; i: number } | { by: 'side'; id: string; after: number };

export interface Doing {
  what: 'move' | 'carry' | Handle['by'];
  ids: readonly string[];
  /** Of the first of them, or of what is carried in. */
  kind?: Kind;
  /** What it caught on. */
  hold: Hold | null;
  /** "2.4 m" or "45°" while something is made longer or turned. */
  says: string | null;
}

export interface Now {
  /** Where the pointer is (client px). */
  x: number;
  y: number;
  /** The item or robot under the pointer, unless a finger or a button is down. */
  pointed: string | null;
  /** While another thing is asked for by a click: those that will do. */
  fits: readonly string[];
  doing: Doing | null;
  /** Why a drag did nothing. */
  hint: string | null;
}

export const IDLE: Now = { x: 0, y: 0, pointed: null, fits: [], doing: null, hint: null };
