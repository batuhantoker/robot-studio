/** Keeps a robot that drives clear of the others and of what stands on the stage that is built: what a step would touch, and what it can still do of a command. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Command, STILL, advanceBase } from '../../../../core/motion/locomotion';
import { solveWholeBody } from '../../../../core/solvers/ik/multi';
import type { Viewport } from '../../../../scene/viewport/viewport';
import { type Touched, stopper } from '../../../collision/touched';
import type { RobotSession } from '../../../robots/session';
import type { RobotBase } from '../../../state/types';
import type { Clearance } from './clearance';
import type { Rider } from './rider';
import type { PilotRig } from './rig';

/** Gap kept to another robot, as a share of the body's height: room for a stride to end in. */
const GAP = 0.03;

/** Between two looks for another robot on the way: how far the body goes or slides (m), and it or a joint turns (rad). */
const TRAVEL = 0.02, TURN = 0.05;

/** How far a robot goes in a frame where it is tight (m); the full step of a slow frame would never fit. */
const CREEP = 0.01;

/** To scrape past a robot that has moved up against it: how far to the side the way must be clear (m), and how fast it gives way (m/s). */
const ASIDE = 0.02, GIVE = 0.1;

/** What the robot would touch of another with its base at `at`, in the first of these joint poses that does. */
export type Look = (at: RobotBase, ...poses: number[][]) => Touched | null;

/** A robot as it stands: its joints and its base. */
export interface Standing {
  q: number[];
  pose: RobotBase;
}

export class Neighbours {
  /** On legs, the joint poses at rest and at the top of a step on the spot: where these fit it can stop, and set off again. */
  private stances: number[][] = [];

  constructor(private readonly viewport: Viewport, private readonly clearance: Clearance) {}

  measure(s: RobotSession, rig: PilotRig): void {
    this.stances = measureStances(s, rig);
  }

  /** How a step looks out for them; null where there is nobody and nothing. */
  lookout(s: RobotSession, { q: now, pose }: Standing): Look | null {
    const { neighbours } = s, { viewport } = this;
    if (!neighbours || !(viewport.site.visible || viewport.bystanderKeys().length)) return null;
    const stops = stopper(neighbours(now, pose));
    return (at, ...poses) => {
      for (const q of poses) {
        const hit = stops(neighbours(q, at));
        if (hit) return hit;
      }
      return null;
    };
  }

  /** The stances that fit where it stands, an arm it carries held as it is: any that doesn't fit already must not hold it there. */
  fitting(look: Look, { q, pose }: Standing, rider: Rider): number[][] {
    return rider.carried(this.stances, q).filter((stance) => !look(pose, stance));
  }

  /** Hold back what would run the body into another robot, and keep whatever of the command leads past or away. */
  keepOff(look: Look, stances: number[][], rig: PilotRig, { q, pose }: Standing, cmd: Command, dt: number): Command {
    const { clearance } = this;
    const speed = (c: Command) => Math.hypot(c.forward, c.lateral) + Math.abs(c.turn) * clearance.footprint;
    const near = (c: Command, way: 1 | -1 = 1, from = pose) =>
      speed(c) > 1e-4 ? look(advanceBase(from, c, rig.forward, way * (dt + (GAP * clearance.height) / speed(c))), q, ...stances) : null;
    const hit = near(cmd);
    if (!hit) return cmd;
    clearance.stopFor(hit);
    let free: Command | null = null;
    // Steered wheels turn the body only as they roll.
    if (rig.drive.kind === 'legs' || !rig.drive.curvature) {
      for (const part of ['forward', 'lateral', 'turn'] as const) {
        const more: Command = { ...(free ?? STILL), [part]: cmd[part] };
        if (cmd[part] && !near(more)) free = more;
      }
    }
    if (free) return free;
    const k = Math.min(1, CREEP / (speed(cmd) * dt)), hemmed = !!near(cmd, -1);
    const slow: Command = { forward: k * cmd.forward, lateral: k * cmd.lateral, turn: k * cmd.turn };
    if (hemmed || cmd.forward || cmd.lateral) {
      for (const side of ['lateral', 'forward'] as const) for (const way of cmd[side] ? [] : [1, -1]) {
        const beside = advanceBase(pose, { ...STILL, [side]: way * ASIDE }, rig.forward, 1);
        if (!look(beside, q, ...stances) && !near(cmd, 1, beside)) return { ...slow, [side]: way * Math.min(GIVE, CREEP / dt) };
      }
    }
    // Hemmed in the other way too, it may use what room there is, or it would be stuck.
    return hemmed ? slow : { ...STILL };
  }
}

/** The first contact on the way from where the robot stands to where it would stand. */
export function meets(look: Look, s: RobotSession, rig: PilotRig, { q, pose }: Standing, to: Standing): Touched | null {
  const { drive } = rig, base = to.pose, n = q.length;
  // A wheel is as round however far it has rolled.
  const rolls = new Set(drive.kind === 'wheels' ? [...drive.wheels, ...drive.casters].map((w) => w.spin) : []);
  const steps = [...s.joints.map((j, i) => (rolls.has(i) ? Infinity : j.type === 'hinge' ? TURN : TRAVEL)), TRAVEL, TRAVEL, TURN];
  const from = [...q, pose.x, pose.y, pose.yaw], goal = [...to.q, base.x, base.y, base.yaw];
  const looks = Math.ceil(Math.max(...goal.map((v, i) => Math.abs(v - from[i]) / steps[i])));
  for (let k = 1; k <= looks; k++) {
    const at = goal.map((v, i) => from[i] + ((v - from[i]) * k) / looks);
    const hit = look({ x: at[n], y: at[n + 1], yaw: at[n + 2] }, at.slice(0, n));
    if (hit) return hit;
  }
  return null;
}

function measureStances(s: RobotSession, rig: PilotRig): number[][] {
  const { drive, ready } = rig;
  if (drive.kind !== 'legs') return [];
  const { legs, lift } = drive.gait;
  const step = (phase: number) => solveWholeBody(s.limbs, s.joints, drive.legs.map((limb, i) => {
    const { home: [x, y, z], offset } = legs[i];
    return { limb, point: [x, y, (phase + offset) % 1 < 0.5 ? z + lift : z] as Vec3, level: drive.level[i] };
  }), ready, { restarts: 0, maxIter: 120 }).q;
  return [ready, step(0.25), step(0.75)];
}
