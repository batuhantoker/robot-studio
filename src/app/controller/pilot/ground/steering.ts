/** What the keys, the stick and the mouse ask of a robot on the ground, eased as fast as it can speed up and held back from scenery. */
import { type Command, fitCommand } from '../../../../core/motion/locomotion';
import type { RobotSession } from '../../../robots/session';
import type { DriveCamera } from '../camera';
import type { PilotInput } from '../input';
import type { Clearance } from './clearance';
import type { PilotRig } from './rig';

const approach = (v: number, to: number, step: number) => (Math.abs(to - v) <= step ? to : v + Math.sign(to - v) * step);

export class Steering {
  /** How sharply steered wheels turn the body (1/m); 0 on legs and wheels that don't steer. */
  curvature = 0;
  private steerIn = 0;
  /** Yaw still asked for by the mouse (rad). */
  private pending = 0;
  /** Whether the arrows drive it as well. */
  arrows = false;

  constructor(private readonly input: PilotInput, private readonly camera: DriveCamera, private readonly clearance: Clearance) {}

  reset(): void {
    this.pending = this.steerIn = 0;
  }

  /** The command for this frame, on from the one it moved by in the last. */
  ask(s: RobotSession, rig: PilotRig, cmd: Command, dt: number): Command {
    const mouse = this.input.takeLook();
    if (this.camera.mode === 'pov') {
      this.pending -= mouse.x * 0.0025;
      this.camera.tilt(mouse.y * 0.0025);
    }
    const pace = this.input.fast ? 1 : 0.55, within = (v: number) => Math.min(Math.max(v, -1), 1);
    const also = (plus: string, minus: string) => (this.arrows ? this.input.axis(plus, minus) : 0);
    const turnIn = within(this.input.axis('KeyA', 'KeyD') + also('ArrowLeft', 'ArrowRight') + this.pending / 0.25);
    const ahead = within(this.input.axis('KeyW', 'KeyS') + also('ArrowUp', 'ArrowDown'));
    const accel = (rig.topSpeed / 0.6) * dt, side = this.input.axis('KeyQ', 'KeyE');
    if (rig.drive.kind === 'legs') {
      const forward = approach(cmd.forward, ahead * rig.topSpeed * pace, accel);
      const lateral = approach(cmd.lateral, side * 0.5 * rig.topSpeed * pace, accel);
      const turn = approach(cmd.turn, turnIn * rig.topTurn * pace, (rig.topTurn / 0.4) * dt);
      this.curvature = 0;
      return this.clearance.clear(s, rig, fitCommand(rig.drive.gait, { forward, lateral, turn }));
    }
    this.steerIn = approach(this.steerIn, turnIn, 2.5 * dt);
    this.curvature = this.steerIn * rig.drive.curvature;
    const across = rig.drive.sideways ? side : 0;
    // A mecanum wheel turns for both ways at once.
    const most = (rig.topSpeed * pace) / Math.max(1, Math.abs(ahead) + Math.abs(across));
    const wanted = { forward: approach(cmd.forward, ahead * most, accel), lateral: approach(cmd.lateral, across * most, accel), turn: 0 };
    const free = this.clearance.clear(s, rig, wanted);
    return { ...free, turn: rig.drive.curvature > 0 ? free.forward * this.curvature : this.steerIn * rig.topTurn };
  }

  /** Count the turn it made, moving by `cmd` where `asked` was wanted, off what the mouse still asks for. */
  turned(asked: Command, cmd: Command, dt: number): void {
    // A turn that was held back must not have to be unwound before turning away.
    if (asked.turn && !cmd.turn) [this.pending, this.steerIn] = [0, this.curvature && this.steerIn];
    this.pending = Math.abs(this.pending) < 1e-3 ? 0 : this.pending - cmd.turn * dt;
  }
}
