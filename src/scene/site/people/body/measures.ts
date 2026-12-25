/** The measures of a body: where its joints are when it stands as it is modelled, and how thick it is there. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { Frame, Ring } from '../mesh/field';

export interface Body {
  woman: boolean;
  /** Without shoes (m). */
  tall: number;
  /** Shoulders and frame against what is usual: 1. */
  broad: number;
  /** Flesh: -1 slim, 0 usual, 1 heavy. */
  full: number;
}

/** Of the left side; the right one is its mirror. The `ball` is where the sole of a shoe bends. */
export type Joint = 'waist' | 'chest' | 'neck' | 'head' | 'collar' | 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle' | 'ball';
export type Joints = Readonly<Record<Joint, Vec3>>;

/** What a shoe lifts the body by. */
export const SOLE = 0.028;
/** How far the arms hang from the body as it is modelled: half way to where they work, so that shoulders bend little either way. */
const SPREAD = (32 * Math.PI) / 180;

/** Heights of the body, the hips and the knees, hands and feet are medians of the US Army survey ANSUR II; the other joints and how thick a body is are set to go with them. */
const MAN = {
  tall: 1.755, shoulder: [-0.012, 0.176, 1.4], collar: [0.01, 0.025, 1.42], upper: 0.3, fore: 0.262, hand: 0.193, foot: 0.271, footWidth: 0.102,
  waist: [-0.025, 0, 1.03], chest: [-0.035, 0, 1.2], neck: [-0.045, 0, 1.475], head: [-0.003, 0, 1.605],
  hip: [-0.004, 0.088, 0.899], knee: [-0.007, 0.09, 0.487], ankle: [-0.03, 0.094, 0.078], ball: [0.096, 0.106, -0.014],
} as const;
const WOMAN = {
  tall: 1.626, shoulder: [-0.012, 0.153, 1.295], collar: [0.008, 0.022, 1.315], upper: 0.272, fore: 0.24, hand: 0.18, foot: 0.246, footWidth: 0.093,
  waist: [-0.024, 0, 0.965], chest: [-0.032, 0, 1.115], neck: [-0.042, 0, 1.365], head: [-0.003, 0, 1.49],
  hip: [-0.004, 0.088, 0.844], knee: [-0.007, 0.088, 0.448], ankle: [-0.029, 0.09, 0.072], ball: [0.085, 0.101, -0.014],
} as const;

export const typical = ({ woman }: Body) => (woman ? WOMAN : MAN);
/** How large it is against the body its tables are of. */
export const sizeOf = (b: Body): number => b.tall / typical(b).tall;

/** Down the left arm as it is modelled, the way out from the body, and ahead. */
export const ARM: Pick<Frame, 'along' | 'left' | 'ahead'> = { along: [0, Math.sin(SPREAD), -Math.cos(SPREAD)], left: [0, Math.cos(SPREAD), Math.sin(SPREAD)], ahead: [1, 0, 0] };

export function jointsOf(b: Body): Joints {
  const m = typical(b), s = sizeOf(b);
  const at = ([x, y, z]: readonly [number, number, number], wide = 1): Vec3 => [x * s, y * s * wide, z * s + SOLE];
  const shoulder = at(m.shoulder, b.broad), down = (l: number, ahead: number): Vec3 => [shoulder[0] + ahead * s, shoulder[1] + ARM.along[1] * l * s, shoulder[2] + ARM.along[2] * l * s];
  return {
    waist: at(m.waist), chest: at(m.chest), neck: at(m.neck), head: at(m.head), collar: at(m.collar), shoulder,
    elbow: down(m.upper, -0.014), wrist: down(m.upper + m.fore, 0.012),
    hip: at(m.hip), knee: at(m.knee), ankle: at(m.ankle), ball: at(m.ball),
  };
}

/** Trunk under a thin shirt, from the hips to the neck: height, middle, front, back, left, right, squareness. */
const TRUNK: Record<'man' | 'woman', readonly (readonly [number, number, number, number, number, number])[]> = {
  man: [
    [0.84, -0.013, 0.112, 0.128, 0.182, 2.2], [0.9, -0.013, 0.118, 0.132, 0.182, 2.25], [0.97, -0.012, 0.122, 0.12, 0.176, 2.3], [1.05, -0.01, 0.124, 0.104, 0.168, 2.35],
    [1.13, -0.008, 0.126, 0.102, 0.163, 2.4], [1.21, -0.006, 0.13, 0.113, 0.166, 2.4], [1.28, -0.006, 0.132, 0.125, 0.169, 2.45], [1.34, -0.01, 0.124, 0.128, 0.174, 2.4],
    [1.39, -0.02, 0.104, 0.119, 0.182, 2.25], [1.425, -0.03, 0.082, 0.1, 0.184, 2.1], [1.45, -0.036, 0.068, 0.086, 0.152, 2], [1.47, -0.04, 0.06, 0.074, 0.117, 2], [1.49, -0.042, 0.056, 0.066, 0.09, 2],
    [1.515, -0.042, 0.055, 0.06, 0.07, 2], [1.56, -0.034, 0.056, 0.056, 0.062, 2],
  ],
  woman: [
    [0.8, -0.014, 0.108, 0.132, 0.18, 2.2], [0.86, -0.014, 0.112, 0.134, 0.182, 2.2], [0.92, -0.012, 0.113, 0.12, 0.172, 2.2], [0.98, -0.01, 0.109, 0.1, 0.154, 2.2],
    [1.04, -0.008, 0.103, 0.089, 0.139, 2.25], [1.1, -0.006, 0.108, 0.093, 0.138, 2.3], [1.155, -0.004, 0.122, 0.103, 0.142, 2.3], [1.19, -0.004, 0.126, 0.109, 0.145, 2.25],
    [1.24, -0.008, 0.112, 0.114, 0.149, 2.2], [1.285, -0.018, 0.091, 0.108, 0.157, 2.15], [1.32, -0.028, 0.07, 0.09, 0.158, 2.05], [1.345, -0.033, 0.058, 0.076, 0.124, 2], [1.365, -0.036, 0.052, 0.066, 0.092, 2],
    [1.39, -0.037, 0.049, 0.057, 0.069, 2], [1.44, -0.03, 0.049, 0.05, 0.055, 2],
  ],
};

/** The trunk grown by `ease`, which is how loose what is worn on it is at a height from 0, the hips, to 1, the neck. */
export function trunk(b: Body, ease: (up: number) => number = () => 0): Ring[] {
  const s = sizeOf(b), rows = TRUNK[b.woman ? 'woman' : 'man'], low = rows[0][0], tall = rows[rows.length - 1][0] - low;
  return rows.map(([z, u, front, back, side, n]) => {
    const up = (z - low) / tall, e = ease(up), belly = b.full * Math.exp(-(((up - 0.3) / 0.24) ** 2)), wide = 1 + (b.broad - 1) * Math.min(1, up * 1.6);
    const half = side * s * wide * (1 + 0.07 * b.full * (1 - up)) + e;
    return [z * s + SOLE, u * s, 0, front * s * (1 + 0.05 * b.full) + 0.05 * belly + e, back * s * (1 + 0.05 * b.full) + 0.008 * belly + e, half, half, n];
  });
}

/** Down the arm from the shoulder, in parts of its length to the wrist: middle ahead, front, back, outer, inner. */
const ARMS: readonly (readonly [number, number, number, number, number, number])[] = [
  [-0.115, 0, 0.012, 0.012, 0.006, 0.012], [-0.09, 0, 0.034, 0.036, 0.018, 0.034], [-0.04, 0, 0.052, 0.056, 0.035, 0.05], [0.02, 0, 0.059, 0.062, 0.049, 0.055], [0.1, -0.001, 0.06, 0.06, 0.0545, 0.052],
  [0.2, -0.004, 0.056, 0.055, 0.05, 0.047], [0.32, -0.008, 0.052, 0.05, 0.045, 0.043], [0.45, -0.013, 0.046, 0.045, 0.043, 0.042], [0.535, -0.014, 0.044, 0.045, 0.044, 0.043], [0.62, -0.012, 0.046, 0.042, 0.046, 0.043],
  [0.72, -0.007, 0.042, 0.037, 0.041, 0.038], [0.84, 0.002, 0.034, 0.031, 0.032, 0.029], [0.94, 0.009, 0.029, 0.028, 0.025, 0.023], [1, 0.012, 0.03, 0.029, 0.022, 0.021], [1.08, 0.014, 0.034, 0.032, 0.02, 0.019],
];

export const armLength = (b: Body): number => (typical(b).upper + typical(b).fore) * sizeOf(b);

/** The left arm in its own frame, which starts at the shoulder, grown by `ease` at a part of its length. */
export function arm(b: Body, ease: (t: number) => number = () => 0): { rings: Ring[]; frame: Frame } {
  const long = armLength(b), thick = sizeOf(b) * (b.woman ? 0.9 : 1) * (1 + 0.1 * b.full);
  const rings = ARMS.map(([t, u, front, back, out, inner]): Ring => {
    const e = ease(t);
    return [t * long, u * sizeOf(b), 0, front * thick + e, back * thick + e, out * thick + e, inner * thick + e, 2.05];
  });
  return { rings, frame: { from: jointsOf(b).shoulder, ...ARM } };
}

/** Trouser legs: height, middle ahead, front, back, outer, inner, squareness; the inner one is taken from the middle line. */
const LEGS: Record<'man' | 'woman', readonly (readonly [number, number, number, number, number, number, number])[]> = {
  man: [
    [0.03, -0.024, 0.079, 0.082, 0.069, 0.066, 2.1], [0.07, -0.024, 0.076, 0.081, 0.068, 0.065, 2.1], [0.13, -0.023, 0.071, 0.079, 0.066, 0.063, 2.1], [0.22, -0.019, 0.069, 0.08, 0.066, 0.063, 2.05], [0.32, -0.012, 0.071, 0.083, 0.068, 0.065, 2.05],
    [0.4, -0.005, 0.074, 0.08, 0.069, 0.066, 2.05], [0.47, 0.002, 0.078, 0.073, 0.07, 0.066, 2.1], [0.53, 0.006, 0.078, 0.074, 0.071, 0.067, 2.1], [0.61, 0.004, 0.082, 0.083, 0.077, 0.072, 2.1],
    [0.69, 0.002, 0.089, 0.093, 0.084, 0.078, 2.15], [0.76, 0, 0.094, 0.103, 0.09, 0.085, 2.2], [0.81, -0.002, 0.095, 0.112, 0.094, 0.09, 2.2], [0.87, -0.004, 0.093, 0.116, 0.092, 0.092, 2.2], [0.93, -0.006, 0.08, 0.1, 0.08, 0.09, 2.2],
  ],
  woman: [
    [0.03, -0.022, 0.072, 0.075, 0.062, 0.059, 2.1], [0.07, -0.022, 0.069, 0.074, 0.061, 0.058, 2.1], [0.13, -0.021, 0.065, 0.073, 0.06, 0.057, 2.1], [0.2, -0.017, 0.064, 0.075, 0.061, 0.058, 2.05], [0.29, -0.01, 0.067, 0.079, 0.064, 0.061, 2.05],
    [0.37, -0.005, 0.07, 0.076, 0.065, 0.062, 2.05], [0.43, 0.003, 0.074, 0.069, 0.067, 0.063, 2.1], [0.49, 0.005, 0.075, 0.071, 0.069, 0.066, 2.1], [0.56, 0.003, 0.08, 0.081, 0.077, 0.073, 2.1],
    [0.63, 0.001, 0.088, 0.093, 0.086, 0.079, 2.15], [0.7, -0.001, 0.094, 0.105, 0.093, 0.085, 2.2], [0.75, -0.003, 0.095, 0.115, 0.097, 0.09, 2.2], [0.81, -0.006, 0.092, 0.12, 0.095, 0.092, 2.2], [0.87, -0.008, 0.08, 0.1, 0.082, 0.09, 2.2],
  ],
};
/** Where the seam between the legs is, in parts of the body's height. */
export const CROTCH = 0.462;

/** The left trouser leg, grown by `ease` at a part of the leg's height. */
export function leg(b: Body, ease: (up: number) => number = () => 0): Ring[] {
  const s = sizeOf(b), j = jointsOf(b), rows = LEGS[b.woman ? 'woman' : 'man'], top = rows[rows.length - 1][0];
  return rows.map(([z, u, front, back, out, inner, n]) => {
    const up = z / top, e = ease(up), thick = s * (1 + 0.09 * b.full * (0.4 + 0.6 * up)), below = Math.min(1, up / 0.52);
    const v = up > 0.52 ? j.knee[1] + ((j.hip[1] + 0.003 * s - j.knee[1]) * (up - 0.52)) / 0.48 : j.ankle[1] + (j.knee[1] - j.ankle[1]) * below;
    // Fuller thighs have nowhere to go on the inner side.
    return [z * s + SOLE, u * s, v, front * thick + e, back * thick + e, out * thick + e, Math.min(inner * thick + e, inner * s + 0.4 * e + 0.004), n];
  });
}
