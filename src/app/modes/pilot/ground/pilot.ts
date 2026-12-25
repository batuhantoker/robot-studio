/** Pilot on the ground: drives a robot on its legs or its wheels, a frame at a time, and takes back a step that would touch another robot. */
import { type Command, STILL, advanceBase } from '../../../../core/motion/locomotion';
import type { Touched } from '../../../collision/touched';
import { bodyFor } from '../../../robots/body';
import { type RobotSession, pose as poseModel } from '../../../robots/session';
import type { RobotBase } from '../../../state/types';
import type { Studio } from '../../../studio/studio';
import { wipeWithSetting } from '../arm/process';
import { type DriveCamera, eyeOf } from '../camera';
import { HandPilot } from '../hands/pilot';
import type { PilotInput } from '../input';
import { Clearance } from './clearance';
import { Drivetrain, type Joints } from './drivetrain';
import { type Look, Neighbours, meets } from './neighbours';
import { Rider } from './rider';
import { type Drive, type PilotRig, drivesOf, onGround, pilotRig } from './rig';
import { Steering } from './steering';

export class GroundPilot {
  /** Base pose in the world, and the command as eased toward the keys. */
  pose = { x: 0, y: 0, yaw: 0 };
  cmd: Command = { ...STILL };
  /** Milliseconds the last step took, for keeping an eye on the frame budget. */
  cost = 0;
  /** What to drive on where a robot has both. */
  prefer: Drive = 'wheels';
  private rig: PilotRig | null = null;
  private rigFor: RobotSession | null = null;
  readonly hands: HandPilot;
  readonly rider: Rider;
  readonly clearance: Clearance;
  private readonly steering: Steering;
  private readonly train: Drivetrain;
  private readonly neighbours: Neighbours;

  constructor(private readonly studio: Studio, input: PilotInput, private readonly camera: DriveCamera, private readonly changed: () => void) {
    const { viewport } = studio;
    this.hands = new HandPilot(viewport, input, changed);
    this.rider = new Rider(studio, input, () => this.pose, changed);
    this.clearance = new Clearance(viewport);
    this.steering = new Steering(input, camera, this.clearance);
    this.train = new Drivetrain(this.hands);
    this.neighbours = new Neighbours(viewport, this.clearance);
    wipeWithSetting(studio.store, () => this.hands.tools.wipe());
  }

  /** What the robot is driven on; null while there is none to drive. */
  get drive(): Drive | null {
    return this.rig?.drive.kind ?? null;
  }

  /** Whether it goes sideways too, on legs or mecanum wheels. */
  get sideways(): boolean {
    const drive = this.rig?.drive;
    return drive?.kind === 'legs' || !!drive?.sideways;
  }

  /** The drives on offer; more than one only for legs that end in wheels. */
  drives(): Drive[] {
    const s = this.studio.session;
    return s && onGround(s) ? drivesOf(s, bodyFor(s)) : [];
  }

  /** Drive on this from the next `enter` on. */
  choose(drive: Drive): void {
    this.prefer = drive;
    this.rigFor = null;
  }

  /** Let go of the rig: the robot in control is not one to drive. */
  forget(): void {
    this.rig = this.rigFor = null;
    this.hands.forget();
  }

  enter(s: RobotSession): void {
    const { overlay } = this.studio.viewport;
    if (this.rigFor !== s) {
      // The world floor sits at the assembly's resting floor, not at z = 0.
      this.rig = pilotRig(s, bodyFor(s), s.assembly.floorZ, this.prefer);
      this.rigFor = s;
    }
    const rig = this.rig;
    if (!rig) return;
    this.pose = { x: 0, y: 0, yaw: 0 };
    this.cmd = { ...STILL };
    this.steering.reset();
    this.train.start(rig);
    this.train.q = this.rider.enter(s, this.train.q, rig.drive.kind === 'wheels');
    this.steering.arrows = this.rider.steering.active;
    this.hands.enter(s, rig);
    const { eye, height } = eyeOf(s, rig.forward, overlay);
    // Looking a little down frames the ground ahead and the hands, not the empty studio horizon.
    const over = this.rider.eye(rig.forward);
    this.camera.aim(over?.eye ?? eye, over?.pitch ?? (s.category === 'humanoid' ? -0.7 : -0.32));
    this.clearance.measure(rig, height);
    this.neighbours.measure(s, rig);
    if (this.camera.mode === 'chase') this.chase();
    this.changed();
  }

  /** Hands back the pose of a robot with an arm it was left in; its base goes back to where it stood. */
  exit(): number[] | null {
    // Set down what the hands or the arm hold while the world is still where they carried it to.
    this.hands.exit();
    const q = this.rider.exit(this.studio.store.state.q);
    this.studio.viewport.setWorldShift(0, 0, 0);
    this.pose = { x: 0, y: 0, yaw: 0 };
    this.cmd = { ...STILL };
    return q;
  }

  /** Put the camera behind the robot. */
  chase(): void {
    const s = this.studio.session, rig = this.rig;
    if (!s || !rig) return;
    this.camera.chase(s, rig.forward);
  }

  toggleGrip(): void {
    const s = this.studio.session;
    if (s) this.hands.toggleGrip(s, this.train.q);
  }

  press(code: string): void {
    if (this.rider.steering.active) return this.rider.steering.press(code);
    if (code === 'Tab') this.hands.swap();
    if (code === 'Space') this.toggleGrip();
    if (code === 'KeyR') this.hands.rest();
  }

  /** The joint pose for this frame; also moves the world and, looking out, the camera. */
  step(s: RobotSession, dt: number): number[] | null {
    const { rig, train, steering, neighbours, hands, rider } = this;
    if (!rig || this.rigFor !== s || train.q.length !== s.joints.length) return null;
    const t0 = performance.now();
    const wanted = steering.ask(s, rig, this.cmd, dt), spared = rider.spare(wanted, rig, dt), asked = spared ?? wanted;
    if (spared) this.clearance.stopFor(null);
    const { q } = train, from = { q, pose: this.pose }, playing = hands.playing();
    const look = neighbours.lookout(s, from);
    const stances = look && (asked.forward || asked.lateral || asked.turn) ? neighbours.fitting(look, from, rider) : [];
    const cmd = look ? neighbours.keepOff(look, stances, rig, from, asked, dt) : asked;
    /** One step, taken back when it would touch. */
    const go = (c: Command, joints: Joints = 'drive'): Touched | null => {
      const undo = train.snapshot(), base = advanceBase(this.pose, c, rig.forward, dt);
      train.step(s, rig, c, steering.curvature, dt, joints);
      const hit = rider.meets(q, train.q) ?? (look && (meets(look, s, rig, from, { q: train.q, pose: base }) ?? look(base, ...stances) ?? (train.q === q ? null : this.lands(look, s, base))));
      if (!hit) {
        [this.cmd, this.pose] = [c, base];
        return null;
      }
      undo();
      this.stand(s);
      return hit;
    };
    const hit = go(cmd);
    if (hit) {
      if (hit.robot) this.clearance.stopFor(hit);
      // Its legs or wheels would touch, but as it stands it may still get away, or else put its feet down.
      const slides = hit.robot && (cmd.forward || cmd.lateral || cmd.turn);
      if ((!slides || go(cmd, 'hold')) && go(STILL, 'set down')) this.cmd = { ...STILL };
    }
    steering.turned(wanted, this.cmd, dt);
    if (train.q !== q) hands.follow(s, train.q);
    if (hands.playing() !== playing) this.changed();
    this.studio.viewport.setWorldShift(this.pose.x, this.pose.y, this.pose.yaw);
    hands.tools.work(train.q, dt);
    train.q = rider.step(train.q, dt);
    this.camera.step(rig.forward);
    this.cost = performance.now() - t0;
    return train.q;
  }

  /** What it touches once its new pose stands on the floor, which lifts or lowers it a little. */
  private lands(look: Look, s: RobotSession, base: RobotBase): Touched | null {
    this.stand(s);
    return look(base, this.train.q);
  }

  /** Stand the model as the frame will draw it: a look takes the robot's height from there. */
  private stand(s: RobotSession): void {
    poseModel(s, this.train.q, this.studio.store.state.explode);
    this.studio.viewport.settleActive();
  }
}
