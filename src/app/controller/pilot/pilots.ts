/** Gives the robot in control to the pilot for its kind: on the ground, of an arm by its tool, or in flight. */
import type { RobotSession } from '../../robots/session';
import type { Studio } from '../studio/studio';
import { drivesArm } from './arm/limb';
import { ArmPilot } from './arm/pilot';
import { DriveCamera } from './camera';
import { canFly } from './flight/craft';
import { FlightPilot } from './flight/pilot';
import { GroundPilot } from './ground/pilot';
import { type Drive, onGround } from './ground/rig';
import { PilotInput } from './input';

export class Pilots {
  readonly input: PilotInput;
  readonly camera: DriveCamera;
  readonly ground: GroundPilot;
  readonly arm: ArmPilot;
  readonly flight: FlightPilot;

  constructor(private readonly studio: Studio, private readonly changed: () => void) {
    const { store, viewport } = studio;
    this.input = new PilotInput(
      viewport.canvas,
      () => store.state.mode === 'pilot' && (!!this.ground.drive || this.arm.active || this.flight.active),
      () => this.toggleCamera(),
      () => this.lookingOut,
      (n) => {
        const a = this.ground.hands.actions()[n - 1];
        if (a) this.ground.hands.play(a.id);
      },
      (code) => this.press(code),
    );
    this.camera = new DriveCamera(viewport);
    this.ground = new GroundPilot(studio, this.input, this.camera, changed);
    this.arm = new ArmPilot(studio, this.input, changed);
    this.flight = new FlightPilot(studio, this.input, changed);
    store.on(['mode'], (s) => {
      if (s.mode === 'pilot') return this.enter();
      if (this.arm.active) {
        const q = this.arm.exit();
        // The arm stays where it was driven to; with another robot taking over, the store has that one's pose by now.
        if (viewport.activeKey === s.activeKey) store.set({ q });
      }
      this.flight.exit();
      this.exit();
    });
    store.on(['sessionVersion'], (s) => {
      if (this.arm.active) this.arm.exit();
      this.flight.exit();
      this.exit();
      this.ground.prefer = 'wheels';
      if (s.mode !== 'pilot') return;
      if (this.available()) this.enter();
      else store.set({ mode: 'pose' });
    });
  }

  available(): boolean {
    const s = this.studio.session;
    return !!s && (onGround(s) || drivesArm(s) || canFly(s));
  }

  kind(): Drive | 'arm' | 'flight' | null {
    return this.flight.active ? 'flight' : this.arm.active ? 'arm' : this.ground.drive;
  }

  /** Looking out from a robot on the ground, with the mouse on the look-out camera. */
  get lookingOut(): boolean {
    return this.studio.store.state.mode === 'pilot' && this.camera.mode === 'pov' && !!this.ground.drive;
  }

  /** Change to another way to get around, from where it is. */
  setDrive(drive: Drive): void {
    if (drive === this.kind()) return;
    const { pose } = this.ground;
    this.exit();
    this.ground.choose(drive);
    this.enter();
    this.ground.pose = pose;
  }

  toggleCamera(): void {
    if (this.flight.active) return this.flight.toggleCamera();
    // An arm has nowhere to look out from.
    if (this.arm.active) return;
    const { camera } = this;
    camera.mode = camera.mode === 'chase' ? 'pov' : 'chase';
    if (camera.mode === 'chase') {
      this.input.release();
      this.ground.chase();
    }
    this.changed();
  }

  private press(code: string): void {
    if (this.flight.active) return this.flight.press(code);
    if (this.arm.active) return this.arm.press(code);
    this.ground.press(code);
  }

  private enter(): void {
    const s = this.studio.session;
    if (!s || !this.available()) return;
    this.camera.keep();
    if (canFly(s)) {
      this.ground.forget();
      this.flight.enter(s);
      return;
    }
    if (!onGround(s)) {
      this.ground.forget();
      this.arm.enter(s);
      return;
    }
    this.ground.enter(s);
  }

  private exit(): void {
    this.input.release();
    this.ground.exit();
    this.camera.restore();
    this.changed();
  }

  /** The joint pose for this frame; also moves the world and the camera. */
  step(s: RobotSession, dt: number): number[] | null {
    if (this.flight.active) return this.flight.step(s, dt);
    if (this.arm.active) return this.arm.step(s, dt);
    return this.ground.step(s, dt);
  }
}
