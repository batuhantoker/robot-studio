/** How a body stands at one moment, in the frame of the person: x ahead, y to the left, z up from the floor, in metres and radians. */
import * as THREE from 'three';

/** Leaning ahead, leaning to the left, and turned to the left. */
export interface Lean {
  ahead: number;
  left: number;
  round: number;
}

/** One foot. */
export interface FootStance {
  /** The ankle. */
  at: THREE.Vector3;
  /** Which way the foot points on the floor, how far its toes are up, and the toes themselves against the floor. */
  round: number;
  up: number;
  toes: number;
}

/** One arm: it hangs and swings by its angles, and goes over to where the hand is wanted by `held`, from 0 to 1. */
export interface ArmStance {
  /** Upper arm ahead of and away from the body, forearm bent, forearm turned inward. */
  swing: number;
  out: number;
  bend: number;
  held: number;
  /** The wrist, the way the fingers point and the way the palm looks. */
  at: THREE.Vector3;
  fingers: THREE.Vector3;
  palm: THREE.Vector3;
  /** How far fingers and thumb close: 0 as they hang, negative flatter. */
  grip: number;
  thumb: number;
}

/** For the left side first. */
export interface Stance {
  /** The middle between the hips against where it is as the body is modelled. */
  hips: THREE.Vector3;
  pelvis: Lean;
  waist: Lean;
  chest: Lean;
  neck: Lean;
  head: Lean;
  feet: [FootStance, FootStance];
  arms: [ArmStance, ArmStance];
}

const none = (): Lean => ({ ahead: 0, left: 0, round: 0 });
const foot = (): FootStance => ({ at: new THREE.Vector3(), round: 0, up: 0, toes: 0 });
const arm = (): ArmStance => ({ swing: 0, out: 0, bend: 0, held: 0, at: new THREE.Vector3(), fingers: new THREE.Vector3(1, 0, 0), palm: new THREE.Vector3(0, -1, 0), grip: 0, thumb: 0 });

export const stance = (): Stance => ({ hips: new THREE.Vector3(), pelvis: none(), waist: none(), chest: none(), neck: none(), head: none(), feet: [foot(), foot()], arms: [arm(), arm()] });

const level = (l: Lean): void => {
  l.ahead = l.left = l.round = 0;
};

/** Upright with the arms down, `out` from the body (rad), as it stands before anything moves it. */
export function rested(s: Stance, out: number): void {
  s.hips.set(0, 0, 0);
  for (const l of [s.pelvis, s.waist, s.chest, s.neck, s.head]) level(l);
  for (const a of s.arms) {
    a.swing = -0.015;
    a.out = out;
    a.bend = 0.26;
    a.held = a.thumb = 0;
    a.grip = 0.2;
  }
}
