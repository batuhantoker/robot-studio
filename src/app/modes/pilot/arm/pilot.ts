/** Pilot on a fixed arm: the tool itself is what you drive, by the keys, the stick or the pointer, and a planar base under it by the arrows. */
import { enforceLimits } from '../../../../core/chain/limbs/limits';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { jog } from '../../../collision/jog';
import type { RobotSession } from '../../../robots/session';
import type { Studio } from '../../../studio/studio';
import type { PilotInput } from '../input';
import { ArmCamera } from './camera';
import { BaseDrive } from './drive/base';
import { WayHome } from './drive/home';
import { ArmSteering } from './steering';

export class ArmPilot {
  readonly steering: ArmSteering;
  private readonly home = new WayHome(null);
  private readonly base: BaseDrive;
  private readonly camera: ArmCamera;

  constructor(private readonly studio: Studio, input: PilotInput, changed: () => void) {
    const asks = (): Vec3 => [input.axis('KeyW', 'KeyS'), input.axis('KeyA', 'KeyD'), -input.axis('KeyQ', 'KeyE')];
    this.steering = new ArmSteering(studio, input, { asks, jog, home: this.home }, changed);
    this.base = new BaseDrive(input, (text) => this.steering.say(text));
    this.camera = new ArmCamera(studio.viewport, this.steering.tool);
  }

  get active(): boolean {
    return this.steering.active;
  }

  enter(s: RobotSession): void {
    const { steering, base } = this;
    base.seat(s);
    steering.enter(s, enforceLimits(s.joints, this.studio.store.state.q), base.joints);
    this.camera.frame(s, steering.q);
  }

  /** Stops driving and hands back the pose it left the arm in. */
  exit(): number[] {
    this.camera.exit();
    return this.steering.exit();
  }

  /** The joint pose for this frame. */
  step(s: RobotSession, wall: number): number[] {
    const { steering, base } = this, dt = Math.min(wall, 0.05);
    const move = steering.plan(s, dt), { q } = steering, driven = base.drive(s, q, move.to ?? q, dt);
    if (driven) {
      this.home.stop();
      move.to = driven;
      if (move.turning) {
        move.first ??= [...q];
        for (const i of base.joints!) move.first[i] = driven[i];
      }
    }
    steering.carryOut(s, move, dt);
    this.camera.ride(base.joints, q, steering.q);
    steering.show();
    return steering.q;
  }
}
