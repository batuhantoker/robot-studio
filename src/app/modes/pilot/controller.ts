/**
 * Pilot: drive the active robot with WASD and the mouse at speeds its legs or wheels allow. The robot
 * stays at the origin and the world moves under it; the camera rides behind it or looks out from it.
 * A fixed arm has neither, so Pilot steers its tool instead (arm/); a robot built from parts, or one that
 * rolls and has grippers, takes both at once (ground/rider.ts); an aerial robot flies (flight/).
 */
import type { Command } from '../../../core/motion/locomotion';
import type { RobotSession } from '../../robots/session';
import type { RobotBase } from '../../state/types';
import type { Studio } from '../../studio/studio';
import type { ArmState } from './arm/state';
import type { PilotCamera } from './camera';
import type { FlightState } from './flight/state';
import type { Drive } from './ground/rig';
import type { HandAction } from './hands/actions';
import type { Side } from './hands/hands';
import type { HandState } from './hands/pilot';
import { Pilots } from './pilots';

export class PilotController {
  private readonly pilots: Pilots;
  private readonly listeners: (() => void)[] = [];

  constructor(studio: Studio) {
    this.pilots = new Pilots(studio, () => this.listeners.forEach((fn) => fn()));
  }

  onChange = (fn: () => void) => void this.listeners.push(fn);

  available(): boolean {
    return this.pilots.available();
  }

  kind(): Drive | 'arm' | 'flight' | null {
    return this.pilots.kind();
  }

  /** Base pose in the world, and the command as eased toward the keys. */
  get pose(): RobotBase {
    return this.pilots.ground.pose;
  }

  set pose(pose: RobotBase) {
    this.pilots.ground.pose = pose;
  }

  get cmd(): Command {
    return this.pilots.ground.cmd;
  }

  /** Milliseconds the last step took, for keeping an eye on the frame budget. */
  get cost(): number {
    return this.pilots.ground.cost;
  }

  get camera(): PilotCamera {
    return this.pilots.camera.mode;
  }

  toggleCamera(): void {
    this.pilots.toggleCamera();
  }

  get lookingOut(): boolean {
    return this.pilots.lookingOut;
  }

  /** Something stands in the way of the commanded motion, or did a moment ago. */
  get blocked(): boolean {
    return this.pilots.ground.clearance.blocked;
  }

  /** The contact another robot is in the way with; null for scenery. */
  get blockedBy(): string | null {
    return this.pilots.ground.clearance.blockedBy;
  }

  speed(): number {
    const { flight, arm, ground } = this.pilots;
    if (flight.active) return flight.state()?.speed ?? 0;
    return arm.active ? arm.steering.speed : Math.hypot(ground.cmd.forward, ground.cmd.lateral);
  }

  /** Whether Q and E take it sideways. */
  sideways(): boolean {
    return this.pilots.ground.sideways;
  }

  /** The drives on offer; more than one only for legs that end in wheels. */
  drives(): Drive[] {
    return this.pilots.ground.drives();
  }

  setDrive(drive: Drive): void {
    this.pilots.setDrive(drive);
  }

  /** The aircraft being flown; null when driving or steering an arm. */
  flightState(): FlightState | null {
    const { flight } = this.pilots;
    return flight.active ? flight.state() : null;
  }

  flightRestart(): void {
    this.pilots.flight.restart();
  }

  flightTakeOff(): void {
    this.pilots.flight.takeOffOrLand();
  }

  /** The arm being steered, bolted down or on a robot that drives; null without one. */
  armState(): ArmState | null {
    return this.pilots.steered?.state() ?? null;
  }

  armGrip(): void {
    this.pilots.steered?.toggleGrip();
  }

  armHome(): void {
    this.pilots.steered?.goHome();
  }

  armDown(): void {
    this.pilots.steered?.pointDown();
  }

  armNext(): void {
    this.pilots.steered?.nextArm();
  }

  /** Hand moves on offer while piloting (humanoids). */
  actions(): HandAction[] {
    return this.pilots.ground.hands.actions();
  }

  play(id: string): void {
    this.pilots.ground.hands.play(id);
  }

  playing(): string | null {
    return this.pilots.ground.hands.playing();
  }

  /** The hand the controls move, whether it grips, and whether the hands are off their swing. */
  handState(): HandState | null {
    return this.pilots.ground.hands.state();
  }

  setHand(side: Side): void {
    this.pilots.ground.hands.setHand(side);
  }

  toggleGrip(): void {
    this.pilots.ground.toggleGrip();
  }

  restHands(): void {
    this.pilots.ground.hands.rest();
  }

  /** Hold an on-screen hand button: (forward, left, up), or null to let go. */
  nudge(dir: [number, number, number] | null): void {
    this.pilots.input.pad = dir ?? [0, 0, 0];
  }

  /** Touch driving: the stick (x right, y forward), side step (+1 left), and running. */
  steer(x: number, y: number): void {
    this.pilots.input.stick = { x, y };
  }

  sideStep(v: number): void {
    this.pilots.input.side = v;
  }

  get running(): boolean {
    return this.pilots.input.run;
  }

  set running(on: boolean) {
    this.pilots.input.run = on;
    this.listeners.forEach((fn) => fn());
  }

  /** The joint pose for this frame; also moves the world and, looking out, the camera. */
  step(s: RobotSession, dt: number): number[] | null {
    return this.pilots.step(s, dt);
  }
}
