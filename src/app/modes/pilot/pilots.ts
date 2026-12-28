/** Gives the robot in control to the pilot for its kind: on the ground, of an arm by its tool, or in flight. */
import type { RobotSession } from '../../robots/session';
import { takes } from '../../site/work/duty';
import { acting } from '../../stage/others/parked';
import type { Studio } from '../../studio/studio';
import { drivesArm } from './arm/limb';
import { ArmPilot } from './arm/pilot';
import type { ArmSteering } from './arm/steering';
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
  /** Another robot has taken over, and is yet to be taken up. */
  private due = false;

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
      () => store.state.mode === 'pilot' && takes(store),
    );
    this.camera = new DriveCamera(viewport);
    this.ground = new GroundPilot(studio, this.input, this.camera, changed);
    this.arm = new ArmPilot(studio, this.input, changed);
    this.flight = new FlightPilot(studio, this.input, changed);
    let isIn = false;
    store.on(['mode', 'duty'], (s) => {
      const was = isIn;
      isIn = acting(s) === 'pilot';
      if (isIn === was) return;
      if (isIn) return this.enter();
      if (this.arm.active) this.keep(this.arm.exit());
      this.flight.exit();
      this.keep(this.exit());
    });
    store.on(['sessionVersion'], (s) => {
      if (this.arm.active) this.arm.exit();
      this.flight.exit();
      this.exit();
      this.ground.prefer = 'wheels';
      if (s.mode !== 'pilot') return;
      if (!this.available()) return store.set({ mode: 'pose' });
      if (acting(s) !== 'pilot') return;
      this.due = true;
      // The stage frames a new robot right after it has told of it, and that is the view to come back to.
      queueMicrotask(() => this.due && this.enter());
    });
  }

  available(): boolean {
    const s = this.studio.session;
    return !!s && (onGround(s) || drivesArm(s) || canFly(s));
  }

  kind(): Drive | 'arm' | 'flight' | null {
    return this.flight.active ? 'flight' : this.arm.active ? 'arm' : this.ground.drive;
  }

  /** The arm being steered by its tool: one that is bolted down, or one on a robot that drives. */
  get steered(): ArmSteering | null {
    const { steering } = this.arm.active ? this.arm : this.ground.rider;
    return steering.active ? steering : null;
  }

  /** Looking out from a robot on the ground, with the mouse on the look-out camera. */
  get lookingOut(): boolean {
    return this.studio.store.state.mode === 'pilot' && this.camera.mode === 'pov' && !!this.ground.drive;
  }

  /** Change to another way to get around, from where it is. An arm keeps what it holds; hands, which need legs, let go. */
  setDrive(drive: Drive): void {
    if (drive === this.kind()) return;
    const { pose } = this.ground;
    this.input.release();
    this.ground.hands.exit();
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
    if (this.arm.active) return this.arm.steering.press(code);
    this.ground.press(code);
  }

  private enter(): void {
    this.due = false;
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

  private exit(): number[] | null {
    this.due = false;
    this.input.release();
    const q = this.ground.exit();
    this.camera.restore();
    this.changed();
    return q;
  }

  /** An arm stays where it was driven to; with another robot taking over, the store has that one's pose by now. */
  private keep(q: number[] | null): void {
    const { store, viewport } = this.studio;
    if (q && viewport.activeKey === store.state.activeKey) store.set({ q });
  }

  /** The joint pose for this frame; also moves the world and the camera. */
  step(s: RobotSession, dt: number): number[] | null {
    if (this.flight.active) return this.flight.step(s, dt);
    if (this.arm.active) return this.arm.step(s, dt);
    return this.ground.step(s, dt);
  }
}
