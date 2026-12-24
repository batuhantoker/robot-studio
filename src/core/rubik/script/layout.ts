/** What the finger script is written for: the cube and the fingertips' sizes, and where a hand's fingers stand round it. */

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'] as const;
export type Finger = (typeof FINGERS)[number];

export const HALF = 0.0285;
/** Fingertip pad radii: where a fingertip's centre sits off a face it touches. */
export const PAD = { finger: 0.0078, thumb: 0.0095 };

/** From the cube's centre: to a face, to a fingertip on the far one, to the thumb on the one at its side. */
export const A = HALF, F = HALF + PAD.finger, S = HALF + PAD.thumb;
export const TOP = (2 * HALF) / 3;

/** Sideways position of each finger's knuckle in the hand frame (thumb side positive). */
export type Columns = Partial<Record<Finger, number>>;
/** Where on its own face (depth towards the fingertips, height) the thumb rests, presses each way, and steadies a flip. */
export type ThumbSpots = Record<'rest' | 'cw' | 'ccw' | 'yawR' | 'yawL' | 'flip', [number, number]>;
export interface Layout {
  columns: Columns;
  thumb: ThumbSpots;
}

/**
 * The Shadow right hand's. Its thumb is long: it reaches the upper, far part of its face lying along it, and can't fold
 * onto the low near part, so clockwise presses sit only just towards the wrist.
 */
export const SHADOW_LAYOUT: Layout = {
  columns: { index: 0.038, middle: 0.016, ring: -0.006, little: -0.028 },
  thumb: { rest: [0.008, 0.012], cw: [-0.006, TOP], ccw: [0.014, TOP], yawR: [-0.006, 0.014], yawL: [0.014, 0.014], flip: [0.008, 0.012] },
};
