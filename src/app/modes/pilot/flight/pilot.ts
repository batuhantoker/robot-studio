/**
 * Pilot on an aerial robot: fly it over an airfield. A rotorcraft takes off from a pad, hovers, climbs, turns
 * and slides; a fixed wing starts in the air and flies on throttle, bank and pitch. Rotors spin with power,
 * control surfaces follow the sticks, and the camera chases the craft or rides on board.
 */
import * as THREE from 'three';
import { type Airframe, type Sticks, airframePose, shownRate } from '../../../../core/flight/airframe';
import { type Craft, type FlightInput, attitude } from '../../../../core/flight/craft';
import { FixedWing, wingSpec } from '../../../../core/flight/fixed-wing';
import { Rotorcraft, rotorSpec } from '../../../../core/flight/rotorcraft';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { FlightWorld } from '../../../../scene/flight/world';
import type { RobotSession } from '../../../robots/session';
import type { Studio } from '../../../studio/studio';
import type { PilotInput } from '../input';
import { CraftCamera } from './camera';
import { type CraftBody, airframeFor, measureCraft } from './craft';
import { type FlightState, flightState } from './state';

/** How far a craft may wander from the field, in seconds of its cruise (m = cruise · s). */
const FENCE_S = 90;
const STILL_STICKS: Sticks = { roll: 0, pitch: 0, yaw: 0, flap: 0 };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class FlightPilot {
  private s: RobotSession | null = null;
  private frame: Airframe | null = null;
  private model: Rotorcraft | FixedWing | null = null;
  private world: FlightWorld | null = null;
  private body: CraftBody | null = null;
  private turned = 0;
  private fenced = false;
  private readonly camera: CraftCamera;

  constructor(private readonly studio: Studio, private readonly input: PilotInput, private readonly changed: () => void) {
    this.camera = new CraftCamera(studio.viewport, () => this.active);
  }

  get active(): boolean {
    return !!this.s;
  }

  enter(s: RobotSession): void {
    const { viewport } = this.studio;
    this.s = s;
    this.frame = airframeFor(s);
    this.body = measureCraft(s, this.frame, viewport.overlay);
    const world = (this.world ??= new FlightWorld());
    viewport.setFlight(world.group);
    world.attach(viewport.stage.scene);
    this.camera.enter();
    this.begin();
  }

  /** Put the craft at the start: on its pad, or in the air short of the runway. */
  private begin(): void {
    const world = this.world!, body = this.body!, { wing } = body;
    const gear = body.centre[2] - body.low;
    const spec = wing ? wingSpec(body.span, gear) : rotorSpec(body.span, gear);
    const start = world.setup({ wing, span: body.span, cruise: 'cruise' in spec ? spec.cruise : spec.speed, hover: 'hover' in spec ? spec.hover : 0 });
    const at: Vec3 = [start.at.x, start.at.y, start.at.z + gear];
    this.model = wing ? new FixedWing(spec as ReturnType<typeof wingSpec>, at, start.yaw, start.airborne) : new Rotorcraft(spec as ReturnType<typeof rotorSpec>, at, start.yaw);
    this.turned = 0;
    this.camera.start(at, start.yaw);
    this.fenced = false;
    this.place(this.model.c);
    this.camera.follow(this.model.c, body, world, 0);
    this.changed();
  }

  exit(): void {
    if (!this.s) return;
    const { viewport } = this.studio;
    viewport.setFlight(null);
    this.world?.detach(viewport.stage.scene);
    viewport.setBodyPose(null);
    this.camera.exit();
    this.s = this.frame = this.model = null;
    this.changed();
  }

  toggleCamera(): void {
    this.camera.toggle();
    this.changed();
  }

  /** Back to the start: on the pad, or in the air before the runway. */
  restart(): void {
    if (this.s) this.begin();
  }

  /** Lift off, or come down where it is. */
  takeOffOrLand(): void {
    const m = this.model;
    if (!(m instanceof Rotorcraft)) return;
    if (m.state === 'grounded' || m.state === 'landing') m.takeOff();
    else m.land();
    this.changed();
  }

  press(code: string): void {
    if (code === 'Space') this.takeOffOrLand();
    if (code === 'KeyR') this.restart();
  }

  state(): FlightState | null {
    const m = this.model, world = this.world;
    return m && world && flightState(m, world, this.camera.mode, this.fenced);
  }

  private keys(): FlightInput {
    const i = this.input;
    return { ahead: i.axis('KeyW', 'KeyS'), turn: -i.axis('KeyA', 'KeyD'), climb: -i.axis('KeyQ', 'KeyE'), slide: i.axis('ArrowRight', 'ArrowLeft'), fast: i.fast };
  }

  /** The joint pose for this frame; also flies the craft, the camera and the world. */
  step(s: RobotSession, wall: number): number[] | null {
    const { model: m, world, frame, body } = this;
    if (s !== this.s || !m || !world || !frame || !body) return null;
    const dt = Math.min(wall, 0.05);
    const keys = this.keys();
    const c = m.c, before = new THREE.Vector3(...c.p);
    const fence = FENCE_S * (m instanceof FixedWing ? m.spec.cruise : m.spec.speed);
    const out = Math.hypot(c.p[0], c.p[1]) > fence;
    if (m instanceof FixedWing && (out || (this.fenced && Math.hypot(c.p[0], c.p[1]) > 0.8 * fence))) {
      // Bank toward home until the field is ahead again.
      const off = wrap(Math.atan2(-c.p[1], -c.p[0]) - c.yaw);
      this.fenced = Math.abs(off) > 0.3;
      if (this.fenced) keys.turn = -Math.sign(off);
    } else this.fenced = false;
    const was = m instanceof Rotorcraft ? m.state : null;
    m.step(keys, dt, world.groundAt);
    if (m instanceof Rotorcraft && m.state !== was) this.changed();
    if (m instanceof Rotorcraft) this.blockWalls(m, before);
    if (m instanceof Rotorcraft && out) {
      const k = fence / Math.hypot(c.p[0], c.p[1]);
      [c.p[0], c.p[1]] = [c.p[0] * k, c.p[1] * k];
      this.fenced = true;
    }
    const now = new THREE.Vector3(...c.p);
    if (world.course.pass(before, now)) this.changed();
    this.turned = (this.turned + shownRate(c.power) * dt) % (2 * Math.PI * 64);
    const q = airframePose(frame, s.home, this.turned, m instanceof FixedWing ? m.sticks : STILL_STICKS);
    this.place(c);
    world.update(dt, now, body.radius);
    this.camera.follow(c, body, world, dt);
    return q;
  }

  /** A rotorcraft stops at a wall rather than popping up onto the roof. */
  private blockWalls(m: Rotorcraft, before: THREE.Vector3): void {
    const c = m.c, world = this.world!;
    const roof = world.roofAt(c.p[0], c.p[1]);
    if (roof === null || world.roofAt(before.x, before.y) !== null || before.z - m.spec.gear >= roof - 0.02) return;
    c.p = [before.x, before.y, Math.min(c.p[2], before.z)];
    c.v = [0, 0, c.v[2]];
  }

  /** Hold the robot at the craft's position and attitude, turning it about its own centre. */
  private place(c: Craft): void {
    const { nose, centre: k } = this.body!, R = attitude(c, nose);
    const p: Vec3 = [
      c.p[0] - (R[0] * k[0] + R[1] * k[1] + R[2] * k[2]),
      c.p[1] - (R[3] * k[0] + R[4] * k[1] + R[5] * k[2]),
      c.p[2] - (R[6] * k[0] + R[7] * k[1] + R[8] * k[2]),
    ];
    this.studio.viewport.setBodyPose({ R, p });
  }
}
