/** The bones of one person, stood as a stance says. */
import * as THREE from 'three';
import { BONE, BONES, type LimbBone, type Side, boneOf } from '../bones';
import { ARM, type Body, type Joint, jointsOf, sizeOf } from '../body/measures';
import { handPlace, handSize } from '../body/hand';
import { ease } from '../body/follow';
import type { ArmStance, FootStance, Lean, Stance } from './stance';
import { type Place, bent, halfway, lean, mirror, place, square, turn } from './turns';

const AHEAD = new THREE.Vector3(1, 0, 0), BACK = new THREE.Vector3(-1, 0, 0);
const v = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), pole = new THREE.Vector3(), q = new THREE.Quaternion(), r = new THREE.Quaternion();
const parent = place(), collar = place(), upper = place(), fore = place(), hand = place(), thigh = place(), shin = place(), foot = place();

/** From the clothes over the hips to the middle of a wrist that goes past them (m), and how much of the way out from the body a forearm goes on. */
const PAST = 0.032, OUT = 0.85;

export class Rig {
  readonly bones: THREE.Bone[];
  private readonly at: Record<Joint | 'hips' | 'knuckles' | 'middles' | 'thumb', THREE.Vector3>;
  private readonly spine = { hips: place(), waist: place(), chest: place(), neck: place(), head: place() };

  /** Against the body its measures are of, and the hand against a usual one. */
  readonly size: number;
  readonly hand: number;
  /** How far the arms hang from the body, for the hands to get past what is worn over the hips (rad). */
  readonly hang: number;

  /** `wide` is from the middle to the outside of the clothes there (m). */
  constructor(b: Body, wide = 0) {
    this.size = sizeOf(b);
    this.hand = handSize(b);
    const j = jointsOf(b), inHand = handPlace(b), at = Object.fromEntries(Object.entries(j).map(([k, p]) => [k, new THREE.Vector3(...p)])) as Record<Joint, THREE.Vector3>;
    this.at = {
      ...at, hips: new THREE.Vector3(j.hip[0], 0, j.hip[2]), knuckles: new THREE.Vector3(...inHand([0.091, 0, 0.001])), middles: new THREE.Vector3(...inHand([0.131, 0, 0.014])), thumb: new THREE.Vector3(...inHand([0.03, 0.031, 0.01])),
    };
    const starts: Record<string, THREE.Vector3> = {
      hips: this.at.hips, waist: at.waist, chest: at.chest, neck: at.neck, head: at.head, collar: at.collar, shoulderMid: at.shoulder, upperArm: at.shoulder, elbowMid: at.elbow, forearm: at.elbow, turn: at.wrist, hand: at.wrist,
      fingers: this.at.knuckles, tips: this.at.middles, thumb: this.at.thumb, hipMid: at.hip, thigh: at.hip, kneeMid: at.knee, shin: at.knee, foot: at.ankle, toes: at.ball,
    };
    const [long, low] = this.arm;
    this.hang = Math.asin(Math.min(Math.max(wide + PAST * this.size - at.shoulder.y, 0.05) / (long + OUT * low), 0.35));
    this.bones = BONES.map((name) => {
      const bone = new THREE.Bone(), right = name.startsWith('right ');
      bone.name = name;
      bone.position.copy(starts[name.replace(/^(left|right) /, '')]);
      if (right) bone.position.y *= -1;
      return bone;
    });
  }

  /** How long the two parts of a limb are (m). */
  get arm(): [number, number] {
    return [this.at.elbow.distanceTo(this.at.shoulder), this.at.wrist.distanceTo(this.at.elbow)];
  }

  get leg(): [number, number] {
    return [this.at.knee.distanceTo(this.at.hip), this.at.ankle.distanceTo(this.at.knee)];
  }

  joint(name: Joint | 'hips'): THREE.Vector3 {
    return this.at[name];
  }

  stand(s: Stance): void {
    this.trunk(s);
    this.leg_('left', s.feet[0]);
    this.leg_('right', s.feet[1]);
    this.arm_('left', s.arms[0]);
    this.arm_('right', s.arms[1]);
  }

  private set(bone: number, { p, q: turned }: Place): void {
    this.bones[bone].position.copy(p);
    this.bones[bone].quaternion.copy(turned);
  }

  /** The same for a limb, whose places are worked out on the left. */
  private side(bone: LimbBone, side: Side, at: THREE.Vector3, turned: THREE.Quaternion): void {
    const o = this.bones[boneOf(bone, side)];
    o.position.copy(at);
    o.quaternion.copy(turned);
    if (side === 'right') {
      o.position.y = -o.position.y;
      o.quaternion.set(-turned.x, turned.y, -turned.z, turned.w);
    }
  }

  private trunk(s: Stance): void {
    const { hips, waist, chest, neck, head } = this.spine;
    hips.p.copy(this.at.hips).add(s.hips);
    lean(hips.q, s.pelvis.ahead, s.pelvis.left, s.pelvis.round);
    const next = (to: Place, from: Place, a: THREE.Vector3, b: THREE.Vector3, l: Lean) => {
      to.p.subVectors(b, a).applyQuaternion(from.q).add(from.p);
      to.q.copy(from.q).multiply(lean(q, l.ahead, l.left, l.round));
    };
    next(waist, hips, this.at.hips, this.at.waist, s.waist);
    next(chest, waist, this.at.waist, this.at.chest, s.chest);
    next(neck, chest, this.at.chest, this.at.neck, s.neck);
    next(head, neck, this.at.neck, this.at.head, s.head);
    for (const name of ['hips', 'waist', 'chest', 'neck', 'head'] as const) this.set(BONE[name], this.spine[name]);
  }

  private from(side: Side, of: Place): Place {
    parent.p.copy(of.p);
    parent.q.copy(of.q);
    if (side === 'right') mirror(parent);
    return parent;
  }

  private leg_(side: Side, s: FootStance): void {
    const { hip, knee, ankle, ball, hips } = this.at, from = this.from(side, this.spine.hips), [long, low] = this.leg, sign = side === 'left' ? 1 : -1;
    thigh.p.subVectors(hip, hips).applyQuaternion(from.q).add(from.p);
    foot.p.copy(s.at);
    foot.p.y *= sign;
    // The knee looks where the foot does, a little less so.
    lean(q, 0, 0, sign * s.round * 0.7);
    pole.copy(AHEAD).applyQuaternion(q);
    bent(shin.p, thigh.p, foot.p, pole, long, low);
    square(pole, thigh.p, foot.p);
    turn(thigh.q, v.subVectors(knee, hip), AHEAD, u.subVectors(shin.p, thigh.p), pole);
    turn(shin.q, v.subVectors(ankle, knee), AHEAD, u.subVectors(foot.p, shin.p), pole);
    lean(foot.q, -s.up, 0, sign * s.round);
    this.side('hipMid', side, thigh.p, halfway(q, from.q, thigh.q));
    this.side('thigh', side, thigh.p, thigh.q);
    this.side('kneeMid', side, shin.p, halfway(q, thigh.q, shin.q));
    this.side('shin', side, shin.p, shin.q);
    this.side('foot', side, foot.p, foot.q);
    this.side('toes', side, v.subVectors(ball, ankle).applyQuaternion(foot.q).add(foot.p), lean(q, -s.toes, 0, sign * s.round));
  }

  private arm_(side: Side, s: ArmStance): void {
    const { shoulder, elbow, wrist, chest } = this.at, from = this.from(side, this.spine.chest), [long, low] = this.arm, sign = side === 'left' ? 1 : -1;
    // The shoulder goes along with an arm that reaches far ahead or up.
    collar.p.subVectors(this.at.collar, chest).applyQuaternion(from.q).add(from.p);
    v.copy(s.at);
    v.y *= sign;
    v.sub(u.subVectors(shoulder, chest).applyQuaternion(from.q).add(from.p));
    const far = v.length(), ahead = 0.3 * s.held * ease((far / (long + low) - 0.75) / 0.35) * Math.max(v.x / far, 0), up = 0.32 * s.held * ease((v.z / far + 0.25) / 1.1);
    collar.q.copy(from.q).multiply(lean(q, 0, -0.03 - up, -ahead));
    upper.p.subVectors(shoulder, this.at.collar).applyQuaternion(collar.q).add(collar.p);
    // As it hangs: the arm swings about the shoulder, the forearm bends ahead, and there inward.
    v.set(Math.sin(s.swing), Math.sin(s.out) * Math.cos(s.swing), -Math.cos(s.swing) * Math.cos(s.out)).applyQuaternion(from.q);
    fore.p.copy(upper.p).addScaledVector(v, long);
    const bend = s.swing + s.bend;
    u.set(Math.sin(bend), Math.sin(s.out) * OUT * Math.cos(bend) - 0.2 * ease((bend - 0.25) / 0.7), -Math.cos(bend)).normalize().applyQuaternion(from.q);
    hand.p.copy(fore.p).addScaledVector(u, low);
    pole.copy(BACK).applyQuaternion(from.q);
    if (s.held > 0) {
      v.copy(s.at);
      v.y *= sign;
      hand.p.lerp(v, s.held);
      pole.lerp(u.set(-0.55, 0.42, -0.72).applyQuaternion(from.q), s.held);
      bent(fore.p, upper.p, hand.p, pole, long, low);
    }
    square(pole, upper.p, hand.p);
    turn(upper.q, v.subVectors(elbow, shoulder), BACK, u.subVectors(fore.p, upper.p), pole);
    turn(fore.q, v.subVectors(wrist, elbow), BACK, u.subVectors(hand.p, fore.p), pole);
    // The hand goes on from the forearm as it hangs, and looks where it is told to as it holds.
    hand.q.copy(fore.q);
    if (s.held > 0) {
      v.copy(s.fingers);
      u.copy(s.palm);
      v.y *= sign;
      u.y *= sign;
      turn(r, w.fromArray(ARM.along), q0.fromArray(ARM.left).negate(), v, u);
      hand.q.slerp(r, s.held);
    }
    this.side('collar', side, collar.p, collar.q);
    this.side('shoulderMid', side, upper.p, halfway(q, collar.q, upper.q));
    this.side('upperArm', side, upper.p, upper.q);
    this.side('elbowMid', side, fore.p, halfway(q, upper.q, fore.q));
    this.side('forearm', side, fore.p, fore.q);
    this.side('turn', side, hand.p, halfTwist(q, fore.q, hand.q, v.subVectors(wrist, elbow).normalize()));
    this.side('hand', side, hand.p, hand.q);
    this.fingers(side, s);
  }

  private fingers(side: Side, s: ArmStance): void {
    const { wrist, knuckles, middles, thumb } = this.at;
    v.subVectors(knuckles, wrist).applyQuaternion(hand.q).add(hand.p);
    q.copy(hand.q).multiply(r.setFromAxisAngle(AHEAD, -s.grip));
    this.side('fingers', side, v, q);
    v.add(u.subVectors(middles, knuckles).applyQuaternion(q));
    this.side('tips', side, v, q.multiply(r.setFromAxisAngle(AHEAD, -s.grip * 1.1)));
    v.subVectors(thumb, wrist).applyQuaternion(hand.q).add(hand.p);
    this.side('thumb', side, v, q.copy(hand.q).multiply(r.setFromAxisAngle(w.fromArray(ARM.along), s.thumb)));
  }
}

const q0 = new THREE.Vector3(), rel = new THREE.Quaternion();
/** The turn of `a` and half of what `b` is twisted against it about `axis`. */
function halfTwist(out: THREE.Quaternion, a: THREE.Quaternion, b: THREE.Quaternion, axis: THREE.Vector3): THREE.Quaternion {
  rel.copy(a).invert().multiply(b);
  const along = rel.x * axis.x + rel.y * axis.y + rel.z * axis.z, angle = 2 * Math.atan2(along, rel.w), near = angle > Math.PI ? angle - 2 * Math.PI : angle < -Math.PI ? angle + 2 * Math.PI : angle;
  return out.copy(a).multiply(rel.setFromAxisAngle(axis, near / 2));
}
