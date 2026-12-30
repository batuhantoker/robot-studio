/** How the edges that are welded are bent: so far in from the line where two panels meet, and so far past it (m). The sheets and the spots on them both go by this. */

/** Half of a gap between two panels, and the round of an edge. */
export const GAP = 0.00275, ROUND = 0.003;
/** The middle of a second sheet lies so far behind the first one. */
export const SHEET = 0.0015;

export const FLANGE = {
  /** Round the doors: a ledge the seal sits on, and past it the flange. */
  door: { deep: 0.043, ledge: 0.029, end: 0.043 },
  /** Inside the wheel arches. */
  arch: { deep: 0.0165, end: 0.013 },
  /** Beside the bonnet, on the rail below. */
  rail: { deep: 0.029, end: 0.026 },
  /** The channel between a side and the roof: half as wide as it is. */
  ditch: { deep: 0.0085, half: 0.008 },
  /** Under the sills, straight down: so far in from the skin. */
  sill: { in: 0.045, high: 0.026 },
  /** Behind the glass, for the bead of glue. */
  glass: { deep: 0.014, end: 0.03 },
} as const;

/** A pane of glass: how deep under the sheet round it, how thick, and how much narrower than its gap on every side (m). */
export const PANE = { deep: 0.0015, thick: 0.005, gap: 0.004 };
/** A bead of glue on it: how far in from the line the pane ends at, how wide, and how high before it is pressed on. */
export const BEAD = { in: 0.018, wide: 0.009, high: 0.013 };
