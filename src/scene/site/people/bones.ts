/** The bones a figure is bent with. Each has the frame of the person when the body stands as it is modelled, so a pose is a turn from there. */
const MIDDLE = ['hips', 'waist', 'chest', 'neck', 'head'] as const;
/** `Mid` bones sit in a joint and take half its turn, which keeps it round when it is bent; `turn` takes half the turn of the wrist. */
const LIMBS = [
  'collar', 'shoulderMid', 'upperArm', 'elbowMid', 'forearm', 'turn', 'hand', 'fingers', 'tips', 'thumb',
  'hipMid', 'thigh', 'kneeMid', 'shin', 'foot', 'toes',
] as const;

export type LimbBone = (typeof LIMBS)[number];
export type Side = 'left' | 'right';

export const BONES: readonly string[] = [...MIDDLE, ...LIMBS.map((b) => `left ${b}`), ...LIMBS.map((b) => `right ${b}`)];

/** By name; those of a limb for the left side, `mirrored` gives the right one. */
export const BONE = Object.fromEntries([...MIDDLE, ...LIMBS].map((b, i) => [b, i])) as Record<(typeof MIDDLE)[number] | LimbBone, number>;

/** The bone of the other side. */
export const mirrored = (bone: number): number => (bone < MIDDLE.length ? bone : bone < MIDDLE.length + LIMBS.length ? bone + LIMBS.length : bone - LIMBS.length);
export const boneOf = (bone: LimbBone, side: Side): number => (side === 'left' ? BONE[bone] : mirrored(BONE[bone]));
