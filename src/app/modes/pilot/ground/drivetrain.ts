/** The joints of a robot that drives: legs that step, arms that swing along, wheels that roll and steer. A step can be taken back. */
import { type Vec3, add, norm, scale, sub } from '../../../../core/math/linear/vec';
import { swing } from '../../../../core/motion/caster';
import { type Command, Stepper, gaitTopSpeed, wheelState } from '../../../../core/motion/locomotion';
import { type IkTarget, solveWholeBody } from '../../../../core/solvers/ik/multi';
import type { RobotSession } from '../../../robots/session';
import type { HandPilot } from '../hands/pilot';
import type { PilotRig } from './rig';

/** How the joints go along with a step: striding or rolling, held as they are, or straight back to where the feet rest. */
export type Joints = 'drive' | 'hold' | 'set down';

export class Drivetrain {
  q: number[] = [];
  private spun: number[] = [];
  private stepper: Stepper | null = null;

  constructor(private readonly hands: HandPilot) {}

  /** Stand ready on the drive of a rig. */
  start(rig: PilotRig): void {
    this.q = [...rig.ready];
    this.spun = rig.drive.kind === 'wheels' ? rig.drive.wheels.map(() => 0) : [];
    this.stepper = rig.drive.kind === 'legs' ? new Stepper(rig.drive.gait) : null;
  }

  /** Move the joints along with a step of the body. */
  step(s: RobotSession, rig: PilotRig, c: Command, curvature: number, dt: number, joints: Joints): void {
    if (joints !== 'hold') this.legs(s, rig, c, dt, joints === 'set down');
    if (joints === 'drive') this.wheels(rig, c, curvature, dt);
  }

  private legs(s: RobotSession, rig: PilotRig, cmd: Command, dt: number, down: boolean): void {
    const { hands } = this, { drive } = rig;
    if (drive.kind !== 'legs' || !this.stepper) return;
    const was = this.stepper.walking;
    const feet = down ? this.setDown(this.stepper, dt) : this.stepper.step(cmd, dt);
    const busy = hands.step(this.q, dt);
    if (!was && !this.stepper.walking && !busy) return;
    const targets: IkTarget[] = drive.legs.map((limb, i) => ({ limb, point: feet[i], level: drive.level[i] }));
    for (const a of drive.arms) {
      const f = feet[a.leg], h = drive.gait.legs[a.leg].home, fw = rig.forward;
      // Arms swing with the opposite leg, as a walker's do.
      const swing = 0.6 * ((f[0] - h[0]) * fw[0] + (f[1] - h[1]) * fw[1]);
      const free: Vec3 = [a.home[0] + fw[0] * swing, a.home[1] + fw[1] * swing, a.home[2]];
      targets.push({ limb: a.limb, point: hands.point(a.limb, free) });
    }
    const { working } = hands, fixed = hands.fixed();
    this.q = solveWholeBody(s.limbs, s.joints, targets, this.q, { restarts: 0, maxIter: working ? 10 : 6, tol: 5e-5, fixed }).q;
    hands.fingers(dt);
  }

  /** Bring the feet straight back to rest, at the pace of a stride, for where swinging one there would touch. */
  private setDown({ g, feet }: Stepper, dt: number): Vec3[] {
    const ways = feet.map((f, i) => sub(g.legs[i].home, f)), k = (gaitTopSpeed(g) * dt) / Math.max(...ways.map(norm));
    if (!(k < 1)) this.stepper = new Stepper(g);
    else this.stepper!.feet = feet.map((f, i) => add(f, scale(ways[i], k)));
    return this.stepper!.feet;
  }

  private wheels(rig: PilotRig, cmd: Command, curvature: number, dt: number): void {
    const drive = rig.drive;
    if (drive.kind !== 'wheels') return;
    const w = wheelState(drive.wheels, rig.forward, cmd.forward, curvature, cmd.turn, cmd.lateral);
    const q = [...this.q];
    drive.wheels.forEach((wheel, i) => {
      this.spun[i] += w.rate[i] * dt;
      q[wheel.spin] = rig.ready[wheel.spin] + wheel.spinSign * this.spun[i];
      if (wheel.steer !== null) q[wheel.steer] = rig.ready[wheel.steer] + wheel.steerSign * w.steer[i];
    });
    for (const c of drive.casters) {
      const { angle, rolled } = swing(c, c.hingeSign * (q[c.hinge] - rig.ready[c.hinge]), cmd, rig.forward, dt);
      q[c.hinge] = rig.ready[c.hinge] + c.hingeSign * angle;
      q[c.spin] += (c.spinSign * rolled) / c.radius;
    }
    this.q = q;
  }

  /** Remember what a step of the gait, the wheels and the hands changes; calling the result takes the step back. */
  snapshot(): () => void {
    const { q, stepper } = this, spun = [...this.spun], hands = this.hands.snapshot();
    const gait = stepper && { feet: [...stepper.feet], phase: stepper.phase, walking: stepper.walking };
    return () => {
      [this.q, this.spun, this.stepper] = [q, spun, stepper];
      if (stepper) Object.assign(stepper, gait);
      hands();
    };
  }
}
