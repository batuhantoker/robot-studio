/** Hands at something: how far the body bends for it, and where wrists, fingers and palms go. */
import type * as THREE from 'three';
import { ease } from '../body/follow';
import { drift } from './drift';
import type { Rig } from './rig';
import type { ArmStance, Stance } from './stance';

export interface Hold {
  /** The middle between the hands, in the frame of the person, and how far apart the palms are (m). */
  x: number;
  y: number;
  z: number;
  gap: number;
  /** From 0 to 1: how far the arms have gone over to it, how much it is work and not holding, and how much the person walks meanwhile. */
  held: number;
  busy: number;
  walks: number;
  /** With something in the hands they stay where they are; empty ones are free to move about. */
  empty: boolean;
}

/** From the wrist to the middle of the palm along the hand, from there to its skin, and on to the fingers, which take what the palms don't get to (m), for a hand of the usual size. */
const PALM = 0.07, FLESH = 0.016, FINGERS = 0.075;
/** Parts of a bend taken by the hips, the waist and the chest: over a bench the back stays rather flat. */
const SHARES = [0.55, 0.22, 0.23] as const;

/** Where the shoulders are, seen from the side, when the body is bent by `k` for something low by `low`. */
function shoulders(rig: Rig, k: number, low: number): { x: number; z: number; lean: number; back: number; drop: number } {
  // The hips go back as far as keeps the weight over the feet: not at all for a little lean, and for something far it is over the toes.
  const size = rig.size, lean = k * (0.75 + 0.45 * low), drop = Math.min(k, 1.15) * low * 0.42 * size, back = (0.27 * Math.sin(lean) - 0.045 * ease(lean / 0.45)) * (1 - 0.45 * ease((k - 0.8) / 0.7)) * size + 0.12 * drop;
  const line = [rig.joint('hips'), rig.joint('waist'), rig.joint('chest'), rig.joint('shoulder')];
  let x = line[0].x - back, z = line[0].z - drop, turn = 0;
  SHARES.forEach((share, i) => {
    turn += share * lean;
    const dx = line[i + 1].x - line[i].x, dz = line[i + 1].z - line[i].z;
    x += dx * Math.cos(turn) + dz * Math.sin(turn);
    z += dz * Math.cos(turn) - dx * Math.sin(turn);
  });
  return { x, z, lean, back, drop };
}

/** Bends the body as little as lets the arms get there with the elbows still bent, less so the further it bends, and looks at it. Gives where the shoulders are then, and how far down the hand it is taken. */
function bend(s: Stance, rig: Rig, { x, y, z, gap, held, busy, walks }: Hold): { x: number; z: number; palm: number } {
  const [upper, fore] = rig.arm, low = ease((0.95 * rig.size - z) / (0.75 * rig.size));
  const aside = Math.max(Math.abs(rig.joint('shoulder').y - gap / 2), 0) + Math.abs(y), short = (k: number): number => {
    const at = shoulders(rig, k, low);
    return Math.hypot(at.x - x, at.z - z, aside) - (0.955 + 0.03 * ease((k - 0.6) / 0.6)) * (upper + fore) - PALM * rig.hand;
  };
  // For something over the shoulders one stretches; to bend would only take them down.
  const most = 1.5 - 1.35 * ease((z - rig.joint('shoulder').z) / (0.3 * rig.size) + 0.5);
  let from = 0, to = most;
  if (short(0) > 0) for (let i = 0; i < 14; i++) {
    const k = (from + to) / 2;
    if (short(k) > 0) from = k;
    else to = k;
  }
  const k = short(0) > 0 ? to : 0, at = shoulders(rig, k, low), lean = at.lean * held;
  s.hips.x -= at.back * held;
  s.hips.z -= at.drop * held;
  s.pelvis.ahead += lean * SHARES[0];
  s.waist.ahead += lean * SHARES[1];
  s.chest.ahead += lean * SHARES[2];
  // Something carried is held against the pull of its weight.
  const load = held * (1 - busy) * (1 - ease(k * 4)) * ease(gap / 0.2);
  s.pelvis.ahead -= 0.02 * load;
  s.waist.ahead -= 0.03 * load;
  s.hips.x += 0.012 * load;
  const eyes = rig.joint('head'), down = Math.atan2(Math.max(eyes.z + at.z - rig.joint('shoulder').z - z, 0), Math.max(x - at.x, 0.12));
  const cares = held * (1 - walks) * (0.3 + 0.7 * Math.max(busy, ease(k * 3))), nod = Math.min(Math.max(down * 0.62 - at.lean, -0.65), 0.6) * cares;
  s.neck.ahead += nod * 0.5;
  s.head.ahead += nod * 0.5;
  return { x: at.x, z: at.z, palm: PALM * rig.hand + Math.min(Math.max(short(k), 0), FINGERS * rig.hand) };
}

const norm = (v: THREE.Vector3, x: number, y: number, z: number): THREE.Vector3 => v.set(x, y, z).normalize();

/** One arm at its side of what is held. */
function put(arm: ArmStance, rig: Rig, hold: Hold, side: number, time: number, from: ReturnType<typeof bend>): void {
  const sign = side ? -1 : 1, { busy, held, empty } = hold, size = rig.hand;
  // Busy hands go from one small thing to the next, one of them more than the other.
  const room = busy * (empty ? 1 : 0.2) * (side ? 1 : 0.6), row = 20 + side * 5, every = side ? 0.95 : 1.55;
  const x = hold.x + 0.032 * room * drift(time, row, every, 0.42), y = hold.y + sign * (hold.gap / 2) + 0.026 * room * drift(time, row + 1, every, 0.42), z = hold.z + 0.022 * room * (0.6 + drift(time, row + 2, every, 0.36));
  // Fingers go on from the forearm, whose elbow is under the shoulder as long as what is held is near.
  const near = 1 - ease((Math.hypot(x - from.x, z - from.z) - 0.44) / 0.2), dx = x - from.x + 0.04 * near, dz = z - from.z + 0.28 * near * size, far = Math.hypot(dx, dz) || 1;
  const twist = 0.25 * room * drift(time, row + 3, every, 0.4);
  norm(arm.fingers, dx / far + 0.35, -sign * (0.06 + 0.28 * busy) + twist, dz / far - 0.12 - 0.2 * busy);
  norm(arm.palm, 0, -sign * (1 - 0.5 * busy), -0.95 * busy + 0.12 * (1 - busy));
  arm.palm.addScaledVector(arm.fingers, -arm.palm.dot(arm.fingers)).normalize();
  arm.at.set(x, y, z).addScaledVector(arm.fingers, -from.palm).addScaledVector(arm.palm, -FLESH * size);
  arm.held = ease(held);
  arm.grip += arm.held * (-0.46 * (1 - busy) + busy * (0.05 + 0.2 * drift(time, row + 4, every, 0.3)));
  arm.thumb += arm.held * busy * 0.25;
}

export function reach(s: Stance, rig: Rig, hold: Hold, time: number): void {
  if (hold.held <= 0) return;
  const at = bend(s, rig, { ...hold, held: ease(hold.held) });
  s.arms.forEach((arm, side) => put(arm, rig, hold, side, time, at));
}
