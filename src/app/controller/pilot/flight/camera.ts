/** The camera of a flight: it chases the craft or rides on board, turned about by dragging and brought nearer by the wheel. */
import * as THREE from 'three';
import { type Craft, attitude } from '../../../../core/flight/craft';
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { FlightWorld } from '../../../../scene/flight/world';
import type { Viewport } from '../../../../scene/viewport/viewport';
import type { CraftBody } from './craft';

export type FlightCamera = 'chase' | 'onboard';

const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Saved {
  position: THREE.Vector3;
  target: THREE.Vector3;
  up: THREE.Vector3;
  near: number;
  far: number;
  fov: number;
}

export class CraftCamera {
  mode: FlightCamera = 'chase';
  private chaseYaw = 0;
  private seen = new THREE.Vector3();
  private orbit = { yaw: 0, pitch: 0, zoom: 1, drag: null as { id: number; x: number; y: number } | null, idle: 0 };
  private saved: Saved | null = null;

  constructor(private readonly viewport: Viewport, active: () => boolean) {
    const { canvas } = viewport;
    canvas.addEventListener('pointerdown', (e) => {
      if (!active() || (e.pointerType === 'mouse' && e.button !== 0)) return;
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
      if (!active()) return;
      e.preventDefault();
      this.orbit.zoom = THREE.MathUtils.clamp(this.orbit.zoom * Math.exp(e.deltaY * 0.0012), 0.45, 3);
    }, { passive: false });
  }

  enter(): void {
    const { camera, controls } = this.viewport.stage;
    this.saved ??= { position: camera.position.clone(), target: controls.target.clone(), up: camera.up.clone(), near: camera.near, far: camera.far, fov: camera.fov };
    controls.enabled = false;
  }

  /** Behind a craft that starts at a point, with its heading. */
  start(at: Vec3, yaw: number): void {
    this.chaseYaw = yaw;
    this.seen.set(...at);
    this.orbit = { yaw: 0, pitch: 0, zoom: this.orbit.zoom, drag: null, idle: 0 };
  }

  /** Put the stage's own view back. */
  exit(): void {
    const { camera, controls } = this.viewport.stage;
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
    this.orbit.drag = null;
  }

  toggle(): void {
    this.mode = this.mode === 'chase' ? 'onboard' : 'chase';
    this.orbit.yaw = this.orbit.pitch = 0;
  }

  follow(c: Craft, body: CraftBody, world: FlightWorld, dt: number): void {
    const { camera, controls } = this.viewport.stage;
    const onboard = this.mode === 'onboard';
    const fov = onboard ? (body.wing ? 68 : 82) : 50;
    const near = onboard ? Math.max(0.004, body.radius * 0.02) : THREE.MathUtils.clamp(body.radius * 0.05, 0.005, 0.15);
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
      const T = attitude(c, body.nose), t = body.noseTip, k = body.centre;
      const at = new THREE.Vector3(...c.p).add(new THREE.Vector3(
        T[0] * (t[0] - k[0]) + T[1] * (t[1] - k[1]) + T[2] * (t[2] - k[2]),
        T[3] * (t[0] - k[0]) + T[4] * (t[1] - k[1]) + T[5] * (t[2] - k[2]),
        T[6] * (t[0] - k[0]) + T[7] * (t[1] - k[1]) + T[8] * (t[2] - k[2])));
      // A racing quad's camera tilts up, so it looks ahead while the frame leans forward.
      const tilt = body.wing ? 0.02 : 0.22;
      const look = new THREE.Vector3(Math.cos(o.yaw) * Math.cos(tilt + o.pitch * -0.6), Math.sin(o.yaw) * Math.cos(tilt + o.pitch * -0.6), Math.sin(tilt - o.pitch * 0.6));
      const dir = new THREE.Vector3(R[0] * look.x + R[1] * look.y + R[2] * look.z, R[3] * look.x + R[4] * look.y + R[5] * look.z, R[6] * look.x + R[7] * look.y + R[8] * look.z);
      camera.position.copy(at);
      camera.up.set(R[2], R[5], R[8]);
      controls.target.copy(at).add(dir);
      this.seen.set(...c.p);
      return;
    }
    camera.up.set(0, 0, 1);
    this.chaseYaw += wrap(c.yaw - this.chaseYaw) * ease(dt, body.wing ? 0.4 : 0.3);
    const p = new THREE.Vector3(...c.p);
    if (dt > 0) this.seen.lerp(p, ease(dt, 0.06));
    else this.seen.copy(p);
    const speed = Math.hypot(c.v[0], c.v[1]);
    const dist = Math.max(body.radius * 2.6, body.span * 1.55) * o.zoom * (1 + 0.012 * speed);
    const yaw = this.chaseYaw + Math.PI + o.yaw, pitch = 0.2 + o.pitch;
    const eye = this.seen.clone().add(new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch)).multiplyScalar(dist));
    eye.z = Math.max(eye.z, world.groundAt(eye.x, eye.y) + Math.max(0.6 * body.radius, near * 4));
    const ahead = new THREE.Vector3(Math.cos(this.chaseYaw), Math.sin(this.chaseYaw), 0);
    camera.position.copy(eye);
    controls.target.copy(this.seen).addScaledVector(ahead, dist * 0.3 * Math.cos(o.yaw)).add(new THREE.Vector3(0, 0, body.radius * 0.45));
  }
}
