/**
 * Any hand as the cube choreography needs it, read from its own model: which motors move which finger, where the
 * palm faces, which side the thumb is on, how big a cube suits it and where that cube rests. The Shadow hands keep
 * values measured against their meshes; every other hand is derived, so it can at least try.
 */
import { chainFrames } from '../../../../../core/chain/kinematics/frames';
import { type Limb, limbQ } from '../../../../../core/chain/limbs/types';
import type { ChainFrames } from '../../../../../core/chain/model/types';
import { type Transform, identityTransform, invert } from '../../../../../core/math/linear/transform';
import { type Vec3, cross, dot, sub } from '../../../../../core/math/linear/vec';
import { type MotorMap, gripMotors, jointsFor } from '../../../../../core/prosthesis/motors';
import { type Columns, type Finger, SHADOW_LAYOUT } from '../../../../../core/rubik/script/layout';
import { type RobotSession, pose } from '../../../../robots/session';
import { fingertip } from './fingertip';
import { restOn, shadowRest } from './rest';
import type { HandRig, RigFinger } from './types';
import { basis, local, mean, unit } from './vectors';

const ROLE: Record<string, Finger> = { thumb: 'thumb', index: 'index', middle: 'middle', ring: 'ring', little: 'little', pinky: 'little' };

/** Which Shadow hand it is, by its motors' names; null for any other hand. */
const shadowSide = (map: MotorMap): 'rh' | 'lh' | null => {
  const names = new Set(map.motors.map((m) => m.name));
  for (const side of ['rh', 'lh'] as const) if (['THJ5', 'FFJ0', 'MFJ0', 'RFJ0', 'LFJ5', 'WRJ1'].every((n) => names.has(`${side}_${n}`))) return side;
  return null;
};

/**
 * Hands that can place a fingertip anywhere near the cube: a thumb and two or more fingers, each moved by three or more
 * motors of its own. A hand closed by one synergy, or fingers that only curl, can't turn a layer.
 */
export function handRig(s: RobotSession): HandRig | null {
  const map = s.prosthesis;
  if (!map) return null;
  const limbs = s.limbs.filter((l) => ROLE[l.name]);
  if (!limbs.some((l) => ROLE[l.name] === 'thumb') || limbs.length < 3) return null;
  const count = new Map<number, number>();
  for (const l of s.limbs) for (const k of l.index) count.set(k, (count.get(k) ?? 0) + 1);
  const shared = (k: number) => (count.get(k) ?? 0) > 1;
  const owner = new Map<number, number>();
  limbs.forEach((l, f) => l.index.forEach((k) => !shared(k) && owner.set(k, f)));
  // A motor belongs to the fingers whose own joints it drives; one driving only shared joints is the wrist.
  const fingersOf = map.drives.map((ds) => [...new Set(ds.map((d) => owner.get(d.k)).filter((f): f is number => f !== undefined))]);
  const parent = limbs.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (const fs of fingersOf) for (const f of fs.slice(1)) parent[find(f)] = find(fs[0]);
  const groups = [...new Set(limbs.map((_, i) => find(i)))].map((root) => ({
    fingers: limbs.map((_, i) => i).filter((i) => find(i) === root),
    motors: fingersOf.map((fs, m) => (fs.length && find(fs[0]) === root ? m : -1)).filter((m) => m >= 0),
  })).filter((g) => g.motors.length);
  if (groups.length !== limbs.length || groups.some((g) => g.motors.length < 3)) return null;

  const shadow = shadowSide(map);
  const open = map.grips.find((g) => g.name === 'open');
  const home = map.motors.map((m) => m.home);
  const openMotors = open ? gripMotors(map, open, home) : home;
  fingersOf.forEach((fs, m) => !fs.length && (openMotors[m] = Math.min(Math.max(0, map.motors[m].range[0]), map.motors[m].range[1])));
  const power = map.grips.find((g) => g.name === 'power');
  const closed = power ? gripMotors(map, power, openMotors) : map.motors.map((m) => m.range[1]);
  const qOpen = jointsFor(map, openMotors, s.home), qClosed = jointsFor(map, closed, s.home);
  // MuJoCo posed open: its geoms say where each fingertip really is.
  pose(s, qOpen, 0, s.defaultFocus);

  // The palm is the frame after the last joint every finger shares (the wrist); with no wrist, the model frame.
  const ref = limbs[0];
  const lastShared = ref.index.reduce((last, k, i) => (shared(k) ? i : last), -1);
  const palmFrame = (q: number[]): Transform => (lastShared < 0 ? identityTransform() : chainFrames(ref.chain, limbQ(ref, q)).frames[lastShared]);
  const toPalm = (q: number[], p: Vec3): Vec3 => local(invert(palmFrame(q)), p);
  const firstOwn = (l: Limb) => Math.max(0, l.index.findIndex((k) => !shared(k)));
  const frames = (l: Limb, q: number[]) => chainFrames(l.chain, limbQ(l, q));
  const knuckleOf = (l: Limb, q: number[]) => toPalm(q, frames(l, q).origins[firstOwn(l)]);
  const tipOf = (l: Limb, q: number[]) => toPalm(q, frames(l, q).tip.p);

  const thumb = limbs.find((l) => ROLE[l.name] === 'thumb')!;
  const digits = limbs.filter((l) => l !== thumb);
  const knuckles = digits.map((l) => knuckleOf(l, qOpen));
  const e2 = unit(mean(digits.map((l, i) => sub(tipOf(l, qOpen), knuckles[i]))));
  const curl = mean(digits.map((l) => sub(tipOf(l, qClosed), tipOf(l, qOpen))));
  let e3 = unit(sub(curl, e2.map((v) => v * dot(curl, e2)) as Vec3));
  const e1 = unit(cross(e2, e3));
  e3 = cross(e1, e2);
  const row = mean(knuckles);
  const mirror = dot(sub(knuckleOf(thumb, qOpen), row), e1) < 0;
  const axes = shadow ? basis([1, 0, 0], [0, 0, 1], [0, -1, 0]) : basis(e1, e2, e3);
  const length = digits.reduce((sum, l, i) => sum + Math.hypot(...sub(tipOf(l, qOpen), knuckles[i])), 0) / digits.length;
  const scale = shadow ? 1 : Math.min(Math.max(length / 0.096, 0.75), 1.7);

  const names = map.motors.map((m) => m.name);
  const byName = (table: Record<string, number>) =>
    new Map(Object.entries(table).map(([n, v]) => [names.indexOf(`${shadow}_${n}`), v] as const).filter(([i]) => i >= 0));
  const fingers: RigFinger[] = limbs.map((l) => {
    const role = ROLE[l.name];
    if (shadow) {
      const tip = role === 'thumb' ? { c: 0.022, e: 0.031 } : { c: 0.021, e: 0.028 };
      const last = (fr: ChainFrames) => fr.frames[fr.frames.length - 1];
      return {
        role, limb: l, knuckle: role === 'little' ? 4 : 3,
        pad: (fr) => local(last(fr), [0, 0, tip.c]),
        end: (fr) => local(last(fr), [0, 0, tip.e]),
        padRadius: role === 'thumb' ? 0.0095 : 0.0078,
        linkRadius: role === 'thumb' ? 0.0102 : 0.0092,
      };
    }
    const tip = fingertip(s, l, qOpen);
    const last = (fr: ChainFrames) => fr.frames[fr.frames.length - 1];
    return {
      role, limb: l, knuckle: firstOwn(l),
      pad: tip ? (fr) => local(last(fr), tip.centre) : (fr) => fr.tip.p,
      end: tip ? (fr) => local(last(fr), tip.end) : (fr) => fr.tip.p,
      padRadius: tip?.radius ?? (role === 'thumb' ? 0.0085 : 0.0072) * scale,
      linkRadius: Math.max(tip?.radius ?? 0, 0.0092 * scale),
    };
  });

  const hand = shadow ? shadowRest(shadow) : restOn(s, qOpen, palmFrame(qOpen), axes, row, scale, mirror);
  const inHand = invert(hand);
  const columns: Columns = shadow ? SHADOW_LAYOUT.columns : Object.fromEntries(digits.map((l, i) => {
    const x = local(inHand, knuckles[i])[0] / scale;
    return [ROLE[l.name], mirror ? -x : x];
  }));
  return {
    map, q0: s.home, fingers, groups, open: openMotors, palmFrame, hand, axes, scale, columns, mirror, tuned: !!shadow,
    touches: (q) => !!s.collision?.hit(q),
    // J3 past ~80° and a cupped little finger press the Shadow's links into its palm.
    ceiling: shadow ? byName({ FFJ3: 1.38, MFJ3: 1.38, RFJ3: 1.38, LFJ3: 1.38, LFJ5: 0.3 }) : new Map(),
    // A thumb kept long, turning at its base rather than hooking its last joints over the cube.
    posture: shadow ? byName({ THJ3: 0, THJ2: 0, THJ1: 0.25 }) : new Map(),
  };
}
