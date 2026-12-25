/** Where things are at an inspection station: along it from its way in, up from its belts, and aside from its middle (m). */
import { SIDE } from '../../belts/belt';

/** A tote that is turned down ends short of the way out, else what is behind takes it for its next one. */
export const LONG = 1.34;
/** One belt runs under the hood, the other to where goods part. */
export const ENDS = [LONG / 2, LONG] as const;
/** The hood, its opening, and the camera in the middle of it that looks down. */
export const HOOD = { from: 0.08, to: 0.6, high: 0.56, opening: 0.36, wall: 0.03 } as const;
export const CAMERA = 0.34;
/** Goods wait here until the way behind is free. */
export const HOLD = 0.64;
/** Where one that is turned down stands to be pushed out. */
export const OUT = 1;
/** The paddle: a plate that hangs close over the belt, on an arm that goes over the goods. */
export const PADDLE = { long: 0.44, thick: 0.03, high: 0.1, low: 0.006, arm: 0.33 } as const;
/** The box for what is turned down: along the way, aside, and how far it reaches over the belts. */
export const BIN = { long: 0.74, deep: 0.645, high: 0.4 } as const;
/** How far past its front the paddle pushes. */
export const IN = 0.02;

/** What goods have for their width: on a narrow lane too there is room for the largest. */
export const roomy = (width: number): number => Math.max(width, 0.6);
/** The outside of its frame, the paddle beside the lane, and the front of the box. */
export const edgeOf = (width: number): number => roomy(width) / 2 + SIDE;
export const parkOf = (width: number): number => edgeOf(width) + 0.005;
export const mouthOf = (width: number): number => edgeOf(width) + 0.045;
/** Where the way out to the side begins. */
export const portOf = (width: number): number => width / 2 + SIDE;
