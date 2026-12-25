/** The feet as they are held over their places on the floor, and the hips let down as far as the legs need to reach them. */
import * as THREE from 'three';
import { into } from '../../../../../core/site/frames';
import type { Spot } from '../../../../../core/site/types';
import { ease } from '../../body/follow';
import { join } from '../../mesh/field';
import type { Rig } from '../rig';
import type { FootStance, Stance } from '../stance';
import { lean } from '../turns';
import { type Foot, spotOf } from './foot';
import { type FootNow, footNow, lifted } from './gait';
import type { Legs } from './places';
import type { Steps } from './steps';

/** What is kept of it: how each foot is held, and how far the hips are down (m). */
export interface Held {
  feet: [FootNow, FootNow];
  sunk: number;
}

/** No foot turns faster (rad/s) or is lifted faster, and no hips come up faster than this (m/s): so one kind of step goes over into the next. */
const TURNS = 7, LIFTS = 0.6, RISES = 0.35;
/** The least of a walking step that any step has: the heel comes up first, and lands first. */
const LEAST = 0.35;
/** From where the sole bends to its tip (m). */
const TIP = 0.112;

const v = new THREE.Vector3(), q = new THREE.Quaternion();
const flat = (): FootNow => ({ up: 0, toes: 0, lift: 0 }), walked = flat();

export const toward = (now: number, to: number, by: number): number => now + Math.min(Math.max(to - now, -by), by);

/** Heels and toes leave the floor softly: a knee that is nearly straight shows the least of it at once. */
const softly = (now: number, to: number, dt: number): number => toward(now, to, TURNS * dt * (Math.abs(to) > Math.abs(now) ? Math.min(0.2 + Math.abs(now) / 0.2, 1) : 1));

/** How a foot is held in `dt` seconds, with `size` of the most a step has. */
function goOn(is: FootNow, { air, start, moment }: Foot, { walk, stood }: Steps, size: number, dt: number): void {
  const share = Math.max(ease(walk) * size, LEAST);
  footNow(moment, stood, walked);
  is.up = softly(is.up, walked.up * share, dt);
  is.toes = softly(is.toes, walked.toes * share, dt);
  is.lift = toward(is.lift, walked.lift * share + (air === null ? 0 : lifted((air - start) / (1 - start))) * (1 - share), LIFTS * dt);
}

/** One foot over its place: it turns about the heel or the ball, whichever is down. */
function put(foot: FootStance, rig: Rig, { x, y, yaw }: Spot, { up, toes, lift }: FootNow): void {
  const ankle = rig.joint('ankle'), ball = rig.joint('ball'), rolls = up < 0, px = rolls ? ball.x - ankle.x : -0.056 * rig.size, pz = (rolls ? ball.z : 0) - ankle.z, c = Math.cos(up), d = Math.sin(up);
  // At the very end only the tip of the shoe is down.
  const dip = Math.max(-toes, 0), tip = TIP * rig.size, over = tip * (1 - Math.cos(dip)) + ball.z * Math.sin(dip), rise = tip * Math.sin(dip) - ball.z * (1 - Math.cos(dip));
  const ahead = px - px * c + pz * d + over;
  foot.up = up;
  foot.toes = toes;
  foot.round = yaw;
  foot.at.set(x + ahead * Math.cos(yaw), y + ahead * Math.sin(yaw), ankle.z + pz - px * d - pz * c + rise + lift);
}

/** How far the hips must come down for both legs to reach (m); knees are never quite straight, least so in a walk. */
function short(s: Stance, rig: Rig, feet: readonly Foot[], walk: number): number {
  const long = (rig.leg[0] + rig.leg[1]) * (0.9993 - 0.0025 * walk), soft = 0.001 + 0.006 * walk, hip = rig.joint('hip'), middle = rig.joint('hips');
  lean(q, s.pelvis.ahead, s.pelvis.left, s.pelvis.round);
  return feet.reduce((down, { air }, side) => {
    v.set(hip.x - middle.x, (side ? -1 : 1) * hip.y, 0).applyQuaternion(q).add(middle).add(s.hips);
    const { x, y, z } = s.feet[side].at, over = long ** 2 - (x - v.x) ** 2 - (y - v.y) ** 2, free = air === null ? 0 : 0.2 * ease(air / 0.5) * Math.max(1 - air, 0);
    return down + join(0, z + Math.sqrt(Math.max(over, 0.01)) + free - v.z - down, soft);
  }, 0);
}

/** Puts both feet where the steps have them, `dt` seconds after `held`, or at once when nothing is held yet; gives what is held now. */
export function putFeet(s: Stance, rig: Rig, at: Spot, steps: Steps, legs: Legs, held: Held | null, size: number, dt: number): Held {
  const now = held ?? { feet: [flat(), flat()], sunk: 0 };
  steps.feet.forEach((foot, side) => {
    goOn(now.feet[side], foot, steps, size, held ? dt : Infinity);
    put(s.feet[side], rig, into(at, spotOf(foot, steps.feet[1 - side], side, legs)), now.feet[side]);
  });
  const down = short(s, rig, steps.feet, ease(steps.walk));
  s.hips.z += now.sunk = held ? Math.min(down, now.sunk + RISES * dt) : down;
  return now;
}
