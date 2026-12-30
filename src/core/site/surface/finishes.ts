/** What is done to a part all over: how fast a tool goes over it, from how far, how near to each other its rows are, and what a spot gets of it. */

export type Does = 'sand' | 'paint' | 'scan';

/** A tool that works on surfaces: what it does, and how far from its middle it still does it, where it is held as far off as it should be (m). */
export interface Covers {
  does: Does;
  wide: number;
}

export interface Finish extends Covers {
  /** Along a row (m/s). */
  pace: number;
  /** From its working end to the part (m). */
  off: number;
  /** From one row to the next, how far inside the edge the first one is, and how far before the edge each ends, or below 0 past it (m). */
  apart: number;
  inside: number;
  ends: number;
  /** A place is gone over again while a spot there has less than this share of what it gets on the average, and a spot is done once it has so much of it. */
  wants: number;
  enough: number;
  /** How much of that it gets a second: so far off along the tool, so far from its middle (m), and with its way out turned so far towards the tool (a cosine). */
  gives(off: number, aside: number, faces: number): number;
}

/** In the order they are done to a part. */
export const ORDER: readonly Does[] = ['sand', 'paint', 'scan'];

/** How it is said of a part or a unit that it is being done, and that it was. */
export const DONE: Readonly<Record<Does | 'weld' | 'fit', readonly [doing: string, done: string]>> = { sand: ['Sanding', 'sanded'], paint: ['Painting', 'painted'], scan: ['Scanning', 'scanned'], weld: ['Welding', 'welded'], fit: ['Fitting', 'fitted'] };

/**
 * Painting robots go at 0.5 to 0.8 m/s, 0.2 m off, with each row half over the one before; a scanner for robots sees 0.31 m wide
 * from 0.3 m, sharp over 0.25 m, and goes at 0.1 to 0.8 m/s. For sanding, a guide says to start with 0.05 to 0.15 m/s.
 * A round pad can't give the corners of a part more than a quarter to a third.
 */
const PACE = { sand: 0.1, paint: 0.6, scan: 0.3 };
export const OFF = { sand: 0, paint: 0.2, scan: 0.3 };
/** A pad lies on what is this near to it (m) and faces it this much. */
const TOUCHES = 0.012, FLAT = 0.9;
/** How far off a scanner sees sharply (m), and how much a spot has to face it. */
const SHARP = [0.175, 0.425], FACES = Math.cos(Math.PI / 4);
/** The share of a round spray that hits, spread as it is, of one that would be as thick all over as in its middle. */
const THIN = 0.5 - 2 / Math.PI ** 2;

const cache = new Map<string, Finish>();

/** The same one for the same tool that goes as fast, `speed` times as fast as usual. */
export function finishOf({ does, wide }: Covers, speed = 1): Finish {
  const key = `${does} ${wide} ${speed}`, was = cache.get(key) ?? made(does, wide, speed * PACE[does]);
  cache.set(key, was);
  return was;
}

/** However fast it goes, it is set so that a spot gets as much. */
function made(does: Does, wide: number, pace: number): Finish {
  const off = OFF[does], area = Math.PI * wide * wide, own = { does, wide, pace, off };
  if (does === 'sand') {
    const apart = 0.8 * wide, a = (pace * apart) / area;
    return { ...own, apart, inside: 0.3 * wide, ends: 0.3 * wide, wants: 0.5, enough: 0.25, gives: (far, aside, faces) => (Math.abs(far) < TOUCHES && aside < wide && faces > FLAT ? a : 0) };
  }
  if (does === 'scan') {
    const apart = 1.6 * wide, a = (pace * apart) / area;
    return { ...own, apart, inside: 0.6 * wide, ends: 0.3 * wide, wants: 0.3, enough: 0.3, gives: (far, aside, faces) => (far > SHARP[0] && far < SHARP[1] && aside < (wide * far) / off && faces > FACES ? a : 0) };
  }
  // The spray opens into a cone, so further off it is wider and thinner.
  const apart = 0.9 * wide, a = (pace * apart) / (area * THIN);
  return {
    ...own, apart, inside: 0, ends: -1.6 * wide, wants: 0.8, enough: 0.8,
    gives(far, aside, faces) {
      const reach = (wide * far) / off;
      return far <= 0 || far > 2 * off || aside >= reach || faces <= 0 ? 0 : a * faces * ((off / far) * Math.cos((Math.PI * aside) / (2 * reach))) ** 2;
    },
  };
}
