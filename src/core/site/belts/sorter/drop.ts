/** How a parcel leaves its carrier: the belt across that throws it out while it still goes along with the loop, then it slides on the rollers of the exit until it goes their way. */

/** A carrier: along the loop, and across it (m). */
export const CARRIER = { long: 0.62, wide: 0.84 };
/** How hard its belt pulls, and how hard what slides is held back (m/s²), and how fast the rollers of an exit go (m/s) (chosen). */
const PULLS = 4, SLIDES = 4.5;
export const ROLLS = 0.6;

export interface Drop {
  /** It is let go so far before the middle of the exit (m), and this long before it lies on the rollers there (s). */
  before: number;
  takes: number;
  /** So far from the middle of the loop it lies then (m). */
  far: number;
  /** So much further along the loop it still slides once its middle is off the carrier (m). */
  slides: number;
  /** In the frame of the exit, `t` seconds after it was let go. */
  at(t: number): { x: number; y: number };
}

const kept = new Map<number, Drop>();

/** On a loop that goes so fast (m/s). */
export function dropOf(pace: number): Drop {
  const drop = kept.get(pace) ?? made(pace);
  kept.set(pace, drop);
  return drop;
}

function made(pace: number): Drop {
  const edge = CARRIER.wide / 2, off = Math.sqrt((2 * edge) / PULLS), aside = PULLS * off - ROLLS, slide = Math.hypot(pace, aside) / SLIDES, before = pace * (off + slide / 2);
  const at = (t: number) => {
    if (t <= off) return { x: (PULLS * t * t) / 2, y: pace * t - before };
    // What it is faster than the rollers, either way, gets less at an even rate.
    const on = t - off, slid = Math.min(on, slide), by = slid - (slid * slid) / 2 / slide;
    return { x: edge + aside * by + ROLLS * on, y: pace * (off + by) - before };
  };
  return { before, takes: off + slide, far: at(off + slide).x, slides: (pace * slide) / 2, at };
}
