/** Which bones a point of the body goes with: by its height on the trunk, by its place along a limb. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { BONE, mirrored } from '../bones';
import { ARM, type Body, CROTCH, SOLE, armLength, jointsOf, sizeOf } from './measures';
import type { Follow } from '../mesh/sheet';

export const ease = (x: number): number => {
  const t = Math.min(Math.max(x, 0), 1);
  return t * t * (3 - 2 * t);
};

/** Shares of the bone before a joint, the one in it and the one after it, `x` past the joint; it bends over `near` before and `far` after it. */
export function across(x: number, near: number, far: number): [number, number, number] {
  return x < 0 ? [ease(-x / near), 1 - ease(-x / near), 0] : [0, 1 - ease(x / far), ease(x / far)];
}

const mix = (...parts: readonly (readonly [Follow, number])[]): Follow => {
  const sum = new Map<number, number>();
  for (const [follow, share] of parts) for (const [b, s] of follow) if (s * share > 0.004) sum.set(b, (sum.get(b) ?? 0) + s * share);
  return [...sum];
};

/** Everything that says how a body of these measures bends. */
export function followsOf(b: Body) {
  const j = jointsOf(b), s = sizeOf(b), long = armLength(b), elbow = (j.elbow[2] - j.shoulder[2]) / (j.wrist[2] - j.shoulder[2]) * long;
  const spine = (z: number): Follow => {
    const up = (at: number, half: number) => ease((z - at) / (2 * half * s) + 0.5);
    const waist = up(j.waist[2] + 0.02 * s, 0.075), chest = up(j.chest[2] + 0.01 * s, 0.085), neck = up(j.neck[2] + 0.02 * s, 0.035);
    return [[BONE.hips, 1 - waist], [BONE.waist, waist - chest], [BONE.chest, chest - neck], [BONE.neck, neck]].filter(([, w]) => w > 0.004) as unknown as Follow;
  };
  /** Along the arm from the shoulder (m). */
  const alongArm = ([x, y, z]: Vec3) => (x - j.shoulder[0]) * ARM.along[0] + (y - j.shoulder[1]) * ARM.along[1] + (z - j.shoulder[2]) * ARM.along[2];
  const arm = (t: number): Follow => {
    const [upper, mid, fore] = across(t - elbow, 0.065 * s, 0.065 * s), turn = ease((t - elbow - 0.06 * s) / (0.12 * s)), hand = ease((t - long + 0.02 * s) / (0.035 * s));
    return mix([[[BONE.upperArm, upper], [BONE.elbowMid, mid], [BONE.forearm, fore * (1 - turn)], [BONE.turn, fore * turn]], 1 - hand], [[[BONE.hand, 1]], hand]);
  };
  /** The hips and the left leg down to the ankle; `over` them for what hangs there. */
  const leg = ([x, y, z]: Vec3, over = false): Follow => {
    // Over the seam the left goes over into the right; at the seam itself it stays with the hips longer.
    const low = over ? 0 : 1 - ease((z - CROTCH * b.tall - SOLE) / (0.07 * s)), inner = (0.075 - 0.05 * ease((j.hip[0] - x) / s / 0.06 - 1)) * s * low * (1 - ease(Math.abs(y) / (0.065 * s))), own = 0.5 + 0.5 * ease(y / (0.11 * s) + low);
    const [hips, mid, thigh] = across(j.hip[2] - z - inner - 0.07 * s, 0.1 * s, 0.1 * s), [above, knee, shin] = across(j.knee[2] - z, 0.075 * s, 0.075 * s);
    return mix([spine(z), above * hips], [[[BONE.hipMid, own], [mirrored(BONE.hipMid), 1 - own]], above * mid], [[[BONE.thigh, own], [mirrored(BONE.thigh), 1 - own]], above * thigh], [[[BONE.kneeMid, 1]], knee], [[[BONE.shin, 1]], shin]);
  };
  /** The trunk with its shoulders, and the sleeve where it comes out of it: `out` is how far past the armhole it is (m), below 0 on the trunk. */
  const top = (p: Vec3, out: number): Follow => {
    const side = ease((Math.abs(p[1]) - 0.05 * s) / (0.09 * s)) * ease((p[2] - j.shoulder[2] + 0.13 * s) / (0.1 * s));
    // Over the hips it bends as the trousers under it do.
    const rest = mix([leg(p, true), 1 - side], [[[BONE.collar, 1]], side]);
    const past = ease(out / (0.12 * s)), stays = out < 0 ? 1 - 0.5 * (1 - ease(-out / (0.12 * s))) : 0.5 * (1 - ease(out / (0.07 * s)));
    return mix([rest, stays], [[[BONE.shoulderMid, 1]], 1 - stays - past], [arm(alongArm(p)), past]);
  };
  return { spine, arm, top, leg, alongArm, elbow };
}

export type Follows = ReturnType<typeof followsOf>;
