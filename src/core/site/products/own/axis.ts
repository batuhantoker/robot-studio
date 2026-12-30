/** Drawing something out along one axis: it gives only in some zones, and all in between stays as it is and only moves. */

/** From where to where it gives (m). */
export type Zone = readonly [from: number, to: number];

export interface Axis {
  to(v: number): number;
  from(v: number): number;
  /** How much longer it gets there. */
  slope(v: number): number;
}

/** It begins and ends to give over so much (m), so that nothing gets a crease. */
const SOFT = 0.12;
/** Where it gives it gets so much shorter or longer at the most. */
const LEAST = 0.5, MOST = 2;
/** What is worked out before, to begin the way back with: so many places, and so far past either end (m). */
const PLACES = 256, PAST = 1;

const eased = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** All of that up to there. */
const summed = (v: number): number => { const t = v / SOFT; return t <= 0 ? 0 : t >= 1 ? v - SOFT / 2 : SOFT * t * t * t * (1 - t / 2); };
const gives = (zones: readonly Zone[], v: number): number => zones.reduce((sum, [a, b]) => sum + eased((v - a) / SOFT) - eased((v - b) / SOFT + 1), 0);
const given = (zones: readonly Zone[], v: number): number => zones.reduce((sum, [a, b]) => sum + summed(v - a) - summed(v - b + SOFT), 0);

/** The least and the most that something from `lo` to `hi` can measure. */
export function spanOf(zones: readonly Zone[], lo: number, hi: number): [least: number, most: number] {
  const all = given(zones, hi) - given(zones, lo);
  return [hi - lo - (1 - LEAST) * all, hi - lo + (MOST - 1) * all];
}

/** So that it goes from `lo` to `hi` no more, but measures `long`. What was in the middle stays there, unless it `stands` on its lower end. */
export function drawnOut(zones: readonly Zone[], [lo, hi]: Zone, long: number, stands = false): Axis {
  const more = (long - hi + lo) / (given(zones, hi) - given(zones, lo)), off = more * (stands ? given(zones, lo) : (given(zones, hi) + given(zones, lo)) / 2);
  const to = (v: number) => v + more * given(zones, v) - off, slope = (v: number) => 1 + more * gives(zones, v), step = (hi - lo + 2 * PAST) / PLACES, start = lo - PAST;
  const known = Float64Array.from({ length: PLACES + 1 }, (_, i) => to(start + i * step));
  return {
    to, slope,
    from(w) {
      let a = 0, b = PLACES;
      while (b - a > 1) { const mid = (a + b) >> 1; if (known[mid] <= w) a = mid; else b = mid; }
      let v = start + step * (a + (w - known[a]) / (known[b] - known[a]));
      for (let i = 0; i < 4; i++) {
        const past = to(v) - w;
        if (Math.abs(past) < 1e-10) break;
        v -= past / slope(v);
      }
      return v;
    },
  };
}
