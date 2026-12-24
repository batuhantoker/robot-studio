/** How the body is held as its legs step, by cycle phase: its height, hips, trunk, waist and arms. */
import { type ArmSwing, armSwings, waistTurn } from '../arms';
import { type Gait, SAMPLES, flightOf, midFlight, toeOff, wrap } from './gait';
import { STOP, type Standing } from './standing';

const TAU = 2 * Math.PI;

export interface Posture {
  arms: ArmSwing[];
  /** How far the hips are turned (-1..1), the share of `bob` the body has sunk, and the trunk's pitch (rad). */
  turn(s: number): number;
  sunk(s: number): number;
  bowed(s: number): number;
  /** Writes the arms and the waist into `q`. */
  upper(s: number, q: number[]): void;
  /** How high the body rides at each sample, from 0 at a foot strike to 1 in mid-flight. */
  rise: number[];
}

function periodicBlur(values: number[], sigma: number): number[] {
  const n = values.length, reach = Math.ceil(4 * sigma);
  const w = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp(-0.5 * ((i - reach) / sigma) ** 2));
  const total = w.reduce((a, b) => a + b, 0);
  return values.map((_, k) => w.reduce((s, v, i) => s + v * values[(((k + i - reach) % n) + n) % n], 0) / total);
}

export function postureOf({ robot, q0, body, legs }: Standing, gait: Gait): Posture {
  // Arms swing against a pair of legs; on four or more they just stay as they are.
  const arms = legs.length === 2 ? armSwings(robot, q0, body) : [], waist = waistTurn(robot, q0, arms);
  const flight = flightOf(gait);
  const swingMid = midFlight(gait);
  const leftLeg = legs.findIndex((p) => p.side === 'left');
  const opposite = (side: string) => legs.findIndex((p) => p.side !== side && p.side !== 'centre');
  const script = gait.script;
  // Hips turn with the rising knee, one way per leg; a body with no left leg stays square.
  const turn = (s: number) => (leftLeg < 0 || legs.length !== 2 ? 0 : Math.cos(TAU * (s - swingMid[leftLeg])));
  const elbows = arms.map((a) => [a.foldTo(gait.handShare), a.foldTo(gait.handShare - gait.handFold)]);
  const hangs = arms.map((a, i) => a.hang(elbows[i][0]));
  // Planned inside the joint's range: a swing clipped at playback kinks, and accelerations turn a kink into a ZMP spike.
  const swings = arms.map((a, i) => {
    const [lo, hi] = robot.joints[a.swing].limits, room = (v: number) => Math.max(a.sense * (v - hangs[i]) - STOP, 0);
    return [Math.min(gait.armForward, room(a.sense > 0 ? hi : lo)), Math.min(gait.armBack, Math.max(-a.sense * ((a.sense > 0 ? lo : hi) - hangs[i]) - STOP, 0))];
  });
  const sunk = script?.sink ?? ((s: number) => (gait.bob ? 0.5 - 0.5 * Math.cos(TAU * s) : 0));
  const bowed = (s: number) => gait.lean + (gait.bow ?? 0) * (script?.bend ?? sunk)(s);
  const upper = (s: number, q: number[]) => {
    arms.forEach((a, i) => {
      const leg = opposite(a.part.side);
      if (leg < 0) return;
      const w = gait.bob ? 2 * sunk(s) - 1 : Math.cos(TAU * (s - swingMid[leg])), [fore, back] = swings[i];
      q[a.swing] = hangs[i] + a.sense * (0.5 * (fore - back) + 0.5 * (fore + back) * w);
      if (a.elbow !== null) q[a.elbow] = elbows[i][0] + (elbows[i][1] - elbows[i][0]) * Math.max(0, w);
      if (a.out !== null) q[a.out] = a.down + a.outSense * gait.armOut;
      if (a.twist !== null) q[a.twist] = q0[a.twist] + a.twistSense * gait.armTwist;
    });
    if (waist) q[waist.joint] = q0[waist.joint] + waist.sense * (gait.hipTurn + gait.shoulderTurn) * turn(s);
    script?.arms?.(s, q);
  };
  const rise = periodicBlur(Array.from({ length: SAMPLES }, (_, k) => Math.max(0, ...gait.lifts.map((l) => {
    const u = wrap(k / SAMPLES - toeOff(gait, l));
    return u < flight ? Math.sin((Math.PI * u) / flight) ** 2 : 0;
  }))), SAMPLES * 0.02);
  return { arms, turn, sunk, bowed, upper, rise };
}
