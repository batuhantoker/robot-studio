/** The planar base some arms stand on, driven in Pilot: the arrows and Z X move it in its own heading. */
import { enforceLimits } from '../../../../../core/chain/limbs/limits';
import { type Vec3, add, norm, scale, sub } from '../../../../../core/math/linear/vec';
import type { RobotSession } from '../../../../robots/session';
import type { PilotInput } from '../../input';

/** A planar base's pace (m/s, rad/s) and how fast it gets there (per s²), walking and with Shift. */
const DRIVE = 0.35;
const FAST_DRIVE = 0.8;
const SPIN = 0.7;
const FAST_SPIN = 1.4;
const DRIVE_ACCEL = 1.5;

/** A studio robot's planar base, its u, v and turn joints; null on anything else. */
export function planarBase(s: RobotSession): [number, number, number] | null {
  const link = s.spec?.links[0];
  if (link?.joint !== 'planar') return null;
  const ids = ['u', 'v', 'turn'].map((k) => s.joints.findIndex((j) => j.name === `${link.name}_${k}`));
  return ids.every((i) => i >= 0) ? (ids as [number, number, number]) : null;
}

export class BaseDrive {
  /** Its u, v and turn joints; null on an arm that stands still. */
  joints: [number, number, number] | null = null;
  /** Its own velocity: forward, to its left, and turning. */
  private vel: Vec3 = [0, 0, 0];

  constructor(private readonly input: PilotInput, private readonly say: (text: string) => void) {}

  seat(s: RobotSession): void {
    this.joints = planarBase(s);
    this.vel = [0, 0, 0];
  }

  /** `q` with the base moved on; null when it stands still. `now` is the pose shown, which keeps step when a turn wraps round. */
  drive(s: RobotSession, now: number[], q: number[], dt: number): number[] | null {
    const base = this.joints, input = this.input;
    if (!base) return null;
    const fast = input.fast;
    const want: Vec3 = [
      input.axis('ArrowUp', 'ArrowDown') * (fast ? FAST_DRIVE : DRIVE),
      input.axis('KeyZ', 'KeyX') * (fast ? FAST_DRIVE : DRIVE),
      input.axis('ArrowLeft', 'ArrowRight') * (fast ? FAST_SPIN : SPIN),
    ];
    const dv = sub(want, this.vel), n = norm(dv), reach = DRIVE_ACCEL * dt * (fast ? 2 : 1);
    this.vel = n <= reach ? want : add(this.vel, scale(dv, reach / n));
    const [ahead, left, turn] = this.vel;
    if (Math.abs(ahead) + Math.abs(left) + Math.abs(turn) < 1e-4) return null;
    const [u, v, t] = base, to = [...q], th = q[t];
    to[u] += (ahead * Math.cos(th) - left * Math.sin(th)) * dt;
    to[v] += (ahead * Math.sin(th) + left * Math.cos(th)) * dt;
    to[t] += turn * dt;
    // A base turns for ever: past half a turn it carries on from the other end of the joint's range.
    const wrap = to[t] > Math.PI ? -2 * Math.PI : to[t] < -Math.PI ? 2 * Math.PI : 0;
    if (wrap) {
      to[t] += wrap;
      now[t] += wrap;
    }
    const joints = s.joints, kept = enforceLimits(joints, to);
    const edge = [u, v].find((i) => kept[i] !== to[i]);
    if (edge !== undefined) this.say(`${joints[edge].name} is at its limit`);
    return kept;
  }
}
