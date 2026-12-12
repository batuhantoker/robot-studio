/**
 * Pilot on an aerial robot: fly it over an airfield. A rotorcraft takes off from a pad, hovers, climbs, turns
 * and slides; a fixed wing starts in the air and flies on throttle, bank and pitch. Rotors spin with power,
 * control surfaces follow the sticks, and the camera chases the craft or rides on board.
 */
import * as THREE from 'three';
import { type Airframe, type Sticks, airframeOf, airframePose, flies, shownRate } from '../../../core/flight/airframe';
import { type Craft, type FlightInput, FixedWing, Rotorcraft, attitude, rotorSpec, wingSpec } from '../../../core/flight/dynamics';
import { type Vec3 } from '../../../core/math/linear/vec';
import { lowestSolidZ, solidBox } from '../../../cad/common/lowest';
import { FlightWorld } from '../../../scene/flight/world';
import { bodyFor } from '../../robots/body';
import type { RobotSession } from '../../robots/session';
import type { Studio } from '../studio';
import type { PilotInput } from './input';

export type FlightCamera = 'chase' | 'onboard';

export interface FlightState {
  wing: boolean;
  camera: FlightCamera;
  /** Ground speed (m/s), height over the ground (m), compass heading (deg), throttle (0..1, fixed wing). */
  speed: number;
  height: number;
  heading: number;
  throttle: number | null;
  phase: 'grounded' | 'lifting' | 'landing' | 'flying';
  gate: number;
  gates: number;
  lap: number | null;
  last: number | null;
  best: number | null;
  /** Why the craft is doing something it was not asked to, if it is. */
  note: string | null;
}

/** How far a craft may wander from the field, in seconds of its cruise (m = cruise · s). */
const FENCE_S = 90;
const STILL_STICKS: Sticks = { roll: 0, pitch: 0, yaw: 0, flap: 0 };

const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const frames = new WeakMap<RobotSession, Airframe>();

function airframeFor(s: RobotSession): Airframe {
  let a = frames.get(s);
  if (!a) frames.set(s, (a = airframeOf(s, s.home, bodyFor(s).forward)));
  return a;
}

/** An aerial robot with rotors or control surfaces to fly with. */
export const canFly = (s: RobotSession): boolean => s.category === 'aerial' && flies(airframeFor(s));

interface Saved {
  position: THREE.Vector3;
  target: THREE.Vector3;
  up: THREE.Vector3;
  near: number;
  far: number;
  fov: number;
}

export class FlightPilot {
  private s: RobotSession | null = null;
  private frame: Airframe | null = null;
  private model: Rotorcraft | FixedWing | null = null;
  private world: FlightWorld | null = null;
  /** The craft in its own frame: bounding centre, centre height over its lowest point, span, radius, nose heading. */
  private centre: Vec3 = [0, 0, 0];
  private low = 0;
  private span = 1;
  private radius = 0.5;
  private nose = 0;
  private noseTip: Vec3 = [0, 0, 0];
  private turned = 0;
  private cam: FlightCamera = 'chase';
  private chaseYaw = 0;
  private seen = new THREE.Vector3();
  private orbit = { yaw: 0, pitch: 0, zoom: 1, drag: null as { id: number; x: number; y: number } | null, idle: 0 };
  private saved: Saved | null = null;
  private fenced = false;

  constructor(private readonly studio: Studio, private readonly input: PilotInput, private readonly changed: () => void) {
    const canvas = studio.viewport.canvas;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.s || (e.pointerType === 'mouse' && e.button !== 0)) return;
      this.orbit.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', (e) => {
      const d = this.orbit.drag;
      if (!d || d.id !== e.pointerId) return;
      this.orbit.yaw -= (e.clientX - d.x) * 0.006;
      this.orbit.pitch = THREE.MathUtils.clamp(this.orbit.pitch + (e.clientY - d.y) * 0.004, -0.5, 1.1);
      [d.x, d.y] = [e.clientX, e.clientY];
    });
    for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => {
      if (this.orbit.drag?.id !== (e as PointerEvent).pointerId) return;
      this.orbit.drag = null;
      this.orbit.idle = performance.now();
    });
    canvas.addEventListener('wheel', (e) => {
      if (!this.s) return;
      e.preventDefault();
      this.orbit.zoom = THREE.MathUtils.clamp(this.orbit.zoom * Math.exp(e.deltaY * 0.0012), 0.45, 3);
    }, { passive: false });
  }

  get active(): boolean {
    return !!this.s;
  }

  get wing(): boolean {
    return this.frame?.kind === 'fixed-wing';
  }

  enter(s: RobotSession): void {
    this.s = s;
    this.frame = airframeFor(s);
    this.measure(s);
    const { viewport } = this.studio;
    const world = (this.world ??= new FlightWorld());
    viewport.setFlight(world.group);
    world.attach(viewport.stage.scene);
    const { camera, controls } = viewport.stage;
    this.saved ??= { position: camera.position.clone(), target: controls.target.clone(), up: camera.up.clone(), near: camera.near, far: camera.far, fov: camera.fov };
    controls.enabled = false;
    this.begin();
  }

  /** Put the craft at the start: on its pad, or in the air short of the runway. */
  private begin(): void {
    const world = this.world!, wing = this.wing;
    const gear = this.centre[2] - this.low;
    const spec = wing ? wingSpec(this.span, gear) : rotorSpec(this.span, gear);
    const start = world.setup({ wing, span: this.span, cruise: 'cruise' in spec ? spec.cruise : spec.speed, hover: 'hover' in spec ? spec.hover : 0 });
    const at: Vec3 = [start.at.x, start.at.y, start.at.z + gear];
    this.model = wing ? new FixedWing(spec as ReturnType<typeof wingSpec>, at, start.yaw, start.airborne) : new Rotorcraft(spec as ReturnType<typeof rotorSpec>, at, start.yaw);
    this.turned = 0;
    this.chaseYaw = start.yaw;
    this.seen.set(...at);
    this.orbit = { yaw: 0, pitch: 0, zoom: this.orbit.zoom, drag: null, idle: 0 };
    this.fenced = false;
    this.place(this.model.c);
    this.camera(0);
    this.changed();
  }

  /** Size up the craft as it stands, in its own frame. */
  private measure(s: RobotSession): void {
    const { overlay } = this.studio.viewport;
    overlay.updateWorldMatrix(true, false);
    const origin = overlay.localToWorld(new THREE.Vector3());
    const box = solidBox(s.assembly.root);
    const c = box.getCenter(new THREE.Vector3()).sub(origin), size = box.getSize(new THREE.Vector3());
    this.centre = [c.x, c.y, c.z];
    this.low = lowestSolidZ(s.assembly.root) - origin.z;
    this.span = Math.max(size.x, size.y, 0.05);
    this.radius = Math.max(size.length() / 2, 0.03);
    const f = this.frame!.forward;
    this.nose = Math.atan2(f[1], f[0]);
    const reach = Math.max(...[box.min, box.max].flatMap((a) => [box.min, box.max].map((b) => f[0] * (a.x - origin.x) + f[1] * (b.y - origin.y))));
    this.noseTip = [f[0] * (reach + 0.04 * this.radius), f[1] * (reach + 0.04 * this.radius), c.z];
  }

  exit(): void {
    if (!this.s) return;
    const { viewport } = this.studio;
    viewport.setFlight(null);
    this.world?.detach(viewport.stage.scene);
    viewport.setBodyPose(null);
    const { camera, controls } = viewport.stage;
    if (this.saved) {
      camera.position.copy(this.saved.position);
      controls.target.copy(this.saved.target);
      camera.up.copy(this.saved.up);
      [camera.near, camera.far, camera.fov] = [this.saved.near, this.saved.far, this.saved.fov];
      camera.updateProjectionMatrix();
      this.saved = null;
    }
    controls.enabled = true;
    controls.update();
    this.s = this.frame = this.model = null;
    this.orbit.drag = null;
    this.changed();
  }

  toggleCamera(): void {
    this.cam = this.cam === 'chase' ? 'onboard' : 'chase';
    this.orbit.yaw = this.orbit.pitch = 0;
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
    if (!m || !world) return null;
    const c = m.c, course = world.course;
    const ground = world.groundAt(c.p[0], c.p[1]);
    const wing = m instanceof FixedWing;
    const phase = m instanceof Rotorcraft ? m.state : c.airborne ? 'flying' : 'grounded';
    const note = this.fenced ? 'At the edge of the map: turning back'
      : wing && m.terrain ? 'Pulling up over rising ground'
        : wing && m.slow ? 'Slow: add throttle or lower the nose'
          : null;
    return {
      wing, camera: this.cam,
      speed: wing ? m.speed : Math.hypot(c.v[0], c.v[1], c.v[2]),
      height: Math.max(0, c.p[2] - m.spec.gear - ground),
      heading: (((90 - (c.yaw * 180) / Math.PI) % 360) + 360) % 360,
      throttle: wing ? m.throttle : null,
      phase, gate: course.next, gates: course.gates.length, lap: course.lapTime, last: course.last, best: course.best, note,
    };
  }

  private keys(): FlightInput {
    const i = this.input;
    return { ahead: i.axis('KeyW', 'KeyS'), turn: -i.axis('KeyA', 'KeyD'), climb: -i.axis('KeyQ', 'KeyE'), slide: i.axis('ArrowRight', 'ArrowLeft'), fast: i.fast };
  }

  /** The joint pose for this frame; also flies the craft, the camera and the world. */
  step(s: RobotSession, wall: number): number[] | null {
    const m = this.model, world = this.world, frame = this.frame;
    if (s !== this.s || !m || !world || !frame) return null;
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
    world.update(dt, now, this.radius);
    this.camera(dt);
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
    const R = attitude(c, this.nose), k = this.centre;
    const p: Vec3 = [
      c.p[0] - (R[0] * k[0] + R[1] * k[1] + R[2] * k[2]),
      c.p[1] - (R[3] * k[0] + R[4] * k[1] + R[5] * k[2]),
      c.p[2] - (R[6] * k[0] + R[7] * k[1] + R[8] * k[2]),
    ];
    this.studio.viewport.setBodyPose({ R, p });
  }

  private camera(dt: number): void {
    const m = this.model!, c = m.c, world = this.world!;
    const { camera, controls } = this.studio.viewport.stage;
    const onboard = this.cam === 'onboard';
    const fov = onboard ? (this.wing ? 68 : 82) : 50;
    const near = onboard ? Math.max(0.004, this.radius * 0.02) : THREE.MathUtils.clamp(this.radius * 0.05, 0.005, 0.15);
    const far = world.range * 1.15;
    if (camera.fov !== fov || camera.near !== near || camera.far !== far) {
      [camera.fov, camera.near, camera.far] = [fov, near, far];
      camera.updateProjectionMatrix();
    }
    const o = this.orbit;
    if (!o.drag && performance.now() - o.idle > 1400) {
      const k = ease(dt, 0.5);
      o.yaw -= wrap(o.yaw) * k;
      o.pitch -= o.pitch * k;
    }
    const R = attitude(c, 0);
    if (onboard) {
      const T = attitude(c, this.nose), t = this.noseTip, k = this.centre;
      const at = new THREE.Vector3(...c.p).add(new THREE.Vector3(
        T[0] * (t[0] - k[0]) + T[1] * (t[1] - k[1]) + T[2] * (t[2] - k[2]),
        T[3] * (t[0] - k[0]) + T[4] * (t[1] - k[1]) + T[5] * (t[2] - k[2]),
        T[6] * (t[0] - k[0]) + T[7] * (t[1] - k[1]) + T[8] * (t[2] - k[2])));
      // A racing quad's camera tilts up, so it looks ahead while the frame leans forward.
      const tilt = this.wing ? 0.02 : 0.22;
      const look = new THREE.Vector3(Math.cos(o.yaw) * Math.cos(tilt + o.pitch * -0.6), Math.sin(o.yaw) * Math.cos(tilt + o.pitch * -0.6), Math.sin(tilt - o.pitch * 0.6));
      const dir = new THREE.Vector3(R[0] * look.x + R[1] * look.y + R[2] * look.z, R[3] * look.x + R[4] * look.y + R[5] * look.z, R[6] * look.x + R[7] * look.y + R[8] * look.z);
      camera.position.copy(at);
      camera.up.set(R[2], R[5], R[8]);
      controls.target.copy(at).add(dir);
      this.seen.set(...c.p);
      return;
    }
    camera.up.set(0, 0, 1);
    this.chaseYaw += wrap(c.yaw - this.chaseYaw) * ease(dt, this.wing ? 0.4 : 0.3);
    const p = new THREE.Vector3(...c.p);
    if (dt > 0) this.seen.lerp(p, ease(dt, 0.06));
    else this.seen.copy(p);
    const speed = Math.hypot(c.v[0], c.v[1]);
    const dist = Math.max(this.radius * 2.6, this.span * 1.55) * o.zoom * (1 + 0.012 * speed);
    const yaw = this.chaseYaw + Math.PI + o.yaw, pitch = 0.2 + o.pitch;
    const eye = this.seen.clone().add(new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch)).multiplyScalar(dist));
    eye.z = Math.max(eye.z, world.groundAt(eye.x, eye.y) + Math.max(0.6 * this.radius, near * 4));
    const ahead = new THREE.Vector3(Math.cos(this.chaseYaw), Math.sin(this.chaseYaw), 0);
    camera.position.copy(eye);
    controls.target.copy(this.seen).addScaledVector(ahead, dist * 0.3 * Math.cos(o.yaw)).add(new THREE.Vector3(0, 0, this.radius * 0.45));
  }
}
