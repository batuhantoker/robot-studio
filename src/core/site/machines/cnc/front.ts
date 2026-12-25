/** What machines have at their front: walls, a panel, and sliding doors, and where those are along y while they open. */
import { smooth } from './program';

/** How thick its walls are (m). */
export const WALL = 0.045;
/** The panel at the right of the opening: how far its middle is in front, up and beside the opening, and its size (m). */
export const PANEL = { ahead: 0.14, up: 1.41, beside: 0.06, deep: 0.07, wide: 0.42, high: 0.54 } as const;

/** An opening in a machine's front: its middle along y, how wide it is, and one door that slides to the viewer's left, or two that part in the middle. */
export interface Opening {
  axis: number;
  opening: number;
  doors: 1 | 2;
}

/** How far behind the front they slide, how thick they are, the strip with the handle that stays in sight beside the opening, and how far they reach behind the front when shut (m). */
export const DOOR = { behind: 0.1, thick: 0.04, stays: 0.07, lap: 0.02 } as const;

/** What is cut out of the front, along y: the opening and the strips beside it. */
export const cutOf = ({ axis, opening, doors }: Opening): [number, number] =>
  [axis - opening / 2 - DOOR.stays, axis + opening / 2 + (doors === 2 ? DOOR.stays : 0)];

/** Where they are along y, `open` from 0 to 1; they slide behind the front beside the opening. */
export function doorsOf(s: Opening, open: number): [number, number][] {
  const [from, to] = cutOf(s), { lap } = DOOR, go = smooth(open);
  if (s.doors === 1) return [[from - lap - go * (s.opening + lap), to + lap - go * (s.opening + lap)]];
  const by = (go * s.opening) / 2;
  return [[from - lap - by, s.axis - by], [s.axis + by, to + lap + by]];
}
