/** What the trunk, the head and hanging arms do: walking, by the steps; standing, by the time. */
import type { Stance } from './stance';
import { drift } from './drift';

const DEG = Math.PI / 180, TURN = 2 * Math.PI;

/** `share` of what a body does at this phase of steps `size` times as long as at an easy walk, `pace` pairs a second; `full` hands keep arms and shoulders still. */
export function walking(s: Stance, phase: number, share: number, size: number, pace: number, full: number): void {
  const a = share * size, turn = Math.cos(TURN * phase), free = 1 - full;
  // Lowest with both feet down; over the foot that stands, sideways too, less so in quick steps.
  s.hips.y += 0.022 * share * Math.min(1 / pace ** 2, 1) * Math.cos(TURN * (phase - 0.31));
  s.hips.z -= share * size ** 3 * (0.0185 + 0.0165 * Math.cos(2 * TURN * (phase - 0.045)));
  s.pelvis.ahead += 3 * DEG * share;
  s.pelvis.round -= 5 * DEG * a * turn;
  s.pelvis.left -= 3.6 * DEG * a * Math.sin(TURN * (phase - 0.03));
  // The shoulders turn against the hips and stay level; the head goes straight on.
  const twist = 8 * DEG * a * turn * (1 - 0.6 * full), level = 3.6 * DEG * a * Math.sin(TURN * (phase - 0.03));
  s.waist.round += twist * 0.45;
  s.chest.round += twist * 0.55;
  s.waist.left += level * 0.55;
  s.chest.left += level * 0.4;
  s.chest.ahead += share * (0.6 * size * DEG + 0.5 * DEG * Math.cos(2 * TURN * (phase - 0.12)));
  s.neck.round -= (twist - 5 * DEG * a * turn) * 0.6;
  s.head.round -= (twist - 5 * DEG * a * turn) * 0.4;
  s.neck.ahead -= 2 * DEG * share;
  s.arms.forEach((arm, side) => {
    const own = Math.cos(TURN * (phase + side / 2)), wide = 21 * DEG * size * size;
    arm.swing += share * free * (-3 * DEG - wide * own);
    arm.bend += share * free * (0.08 * size + (0.2 - 0.17 * own) * size);
    arm.out += share * free * 0.01;
  });
}

/** In a turn the head goes first, then the shoulders, and the hips follow them; `round` is in rad/s. */
export function turning(s: Stance, round: number): void {
  const by = Math.min(Math.max(round * 0.1, -0.3), 0.3);
  s.pelvis.round -= by;
  s.waist.round += by * 0.5;
  s.chest.round += by * 0.5;
  s.neck.round += by * 0.35;
  s.head.round += by * 0.35;
}

/** Breathing, a look round, and now and then the weight from one leg to the other; `share` of it, `free` of the looks and shifts. */
export function resting(s: Stance, time: number, share: number, free: number): void {
  const breath = Math.sin((TURN * time) / 4.1), side = share * free * drift(time, 1, 11.3, 1.5), look = share * free * drift(time, 2, 5.7, 0.8);
  s.chest.ahead -= 0.011 * breath;
  s.neck.ahead += 0.009 * breath;
  s.hips.y += 0.03 * side;
  s.hips.z -= 0.004 * Math.abs(side);
  s.pelvis.left -= 0.05 * side;
  s.waist.left += 0.034 * side;
  s.chest.left += 0.026 * side;
  s.pelvis.round += 0.035 * side;
  s.neck.round += 0.1 * look;
  s.head.round += 0.12 * look;
  s.head.ahead += 0.035 * share * free * drift(time, 3, 7.9, 1.1);
  s.arms.forEach((arm, i) => {
    arm.swing += 0.008 * breath + 0.02 * share * drift(time, 4 + i, 9.1, 1.6);
    arm.bend += 0.03 * share * drift(time, 6 + i, 8.3, 1.4);
  });
}
