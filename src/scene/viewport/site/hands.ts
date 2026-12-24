/** A mouse, a trackpad and fingers on a built stage: a wheel and a pinch come nearer to what is under them, and what a drag takes hold of stays under it. */
import * as THREE from 'three';
import type { Aim } from '../../site/aim';
import { axes, eyeOf } from './look';
import type { Rig } from './rig';
import { firstSeen } from './sight';

/** How much nearer each pixel of a wheel and of a trackpad's pinch comes, as a natural logarithm, and the most one event counts. */
const WHEEL = 0.0016, PINCH = 0.01, MOST = 0.3;
/** Seconds it takes to come most of the way there. */
const LAG = 0.06;
/** Wheel events so close to each other (ms, px) come nearer to the same point. */
const PAUSE = 250, STILL = 8;
/** Things further off than so many times what is looked at count as nearer: each step towards them would be a leap. */
const LEAP = 2.5;

interface Grip {
  /** The point taken hold of, in the stage's frame, and how far along a ray it can get (m). */
  held: THREE.Vector3;
  far: number;
  /** How far apart two fingers are (px). */
  spread: number;
}

export interface HandsOn {
  /** The canvas, and what is drawn on it that can be come near to. */
  canvas: HTMLElement;
  roots(): THREE.Object3D[];
  /** Whether the hands move the view now. */
  free(): boolean;
  /** Told when they begin to. */
  hold(): void;
}

export class Hands {
  private readonly down = new Map<number, { x: number; y: number }>();
  private grip: Grip | null = null;
  private wheel: { x: number; y: number; time: number; point: THREE.Vector3 } | null = null;
  /** How much nearer the wheel has still to come. */
  private due = 0;

  constructor(private readonly rig: Rig, private readonly aim: Aim, private readonly group: THREE.Object3D, private readonly on: HandsOn) {
    const { canvas } = on;
    canvas.addEventListener('wheel', (e) => this.turned(e), { passive: false });
    canvas.addEventListener('pointerdown', (e) => this.pressed(e));
    canvas.addEventListener('pointermove', (e) => this.moved(e));
    for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, (e) => this.lifted(e));
  }

  /** The view goes elsewhere by itself. */
  stop(): void {
    this.due = 0;
  }

  /** Once a frame: a part of the way the wheel asks for. */
  step(dt: number): void {
    if (!this.due || !this.wheel) return;
    const part = Math.abs(this.due) < 1e-3 ? 1 : 1 - Math.exp(-dt / LAG);
    this.nearer(this.wheel.point, this.due * part);
    this.due *= 1 - part;
  }

  /** The point of the stage under a client pixel: of a thing, a robot or the floor. */
  private seen(x: number, y: number): THREE.Vector3 {
    const { from, dir } = this.aim.ray(x, y), { size, lens } = this.rig.look(), floor = -from[2] / dir[2];
    const o = new THREE.Vector3(...from), d = new THREE.Vector3(...dir), at = this.group.localToWorld(o.clone());
    const met = firstSeen(new THREE.Raycaster(at, this.group.localToWorld(o.clone().add(d)).sub(at)), this.on.roots());
    const t = Math.min(met ? met.distanceTo(at) : Infinity, floor > 0 ? floor : Infinity, (LEAP * size) / lens);
    return o.addScaledVector(d, t);
  }

  /** From the eye to a point (m). */
  private off(point: THREE.Vector3): number {
    return point.distanceTo(eyeOf(this.rig.look()));
  }

  /** From now on the view turns about something as far away as a point that was taken hold of. */
  private about(point: THREE.Vector3): void {
    const now = this.rig.look(), eye = eyeOf(now), back = axes(now)[2], far = eye.clone().sub(point).dot(back), target = eye.addScaledVector(back, -far);
    if (this.rig.down === null && far > 0 && this.rig.range().expandByScalar(1).containsPoint(target)) this.rig.put({ ...now, target, size: far * now.lens });
  }

  /** Come nearer to a point, which stays where it is in the picture. */
  private nearer(point: THREE.Vector3, by: number): void {
    const now = this.rig.look(), { size } = this.rig.within({ ...now, size: now.size * Math.exp(-by) });
    this.rig.put({ ...now, size, target: point.clone().lerp(now.target, size / now.size) });
  }

  private turned(e: WheelEvent): void {
    if (!this.on.free()) return;
    e.preventDefault();
    this.on.hold();
    const { clientX: x, clientY: y, timeStamp: time } = e, { wheel } = this, pixels = -e.deltaY * [1, 16, 100][e.deltaMode];
    if (!wheel || time - wheel.time > PAUSE || Math.hypot(x - wheel.x, y - wheel.y) > STILL) {
      this.wheel = { x, y, time, point: this.seen(x, y) };
      this.about(this.wheel.point);
    } else wheel.time = time;
    this.due += THREE.MathUtils.clamp(pixels * (e.ctrlKey ? PINCH : WHEEL), -MOST, MOST);
  }

  /** A drag that moves the view instead of turning it. */
  private moves({ pointerType, button, shiftKey, ctrlKey, metaKey }: PointerEvent): boolean {
    const down = this.rig.down !== null;
    if (pointerType === 'touch') return down || this.down.size > 1;
    return button === 1 || (down ? button === 0 : button === 2 || (button === 0 && (shiftKey || ctrlKey || metaKey)));
  }

  private pressed(e: PointerEvent): void {
    if (!this.on.free()) return;
    this.down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!this.moves(e)) return;
    this.on.canvas.setPointerCapture(e.pointerId);
    this.take();
  }

  private take(): void {
    this.on.hold();
    this.stop();
    const { x, y, spread } = this.middle(), held = this.seen(x, y);
    this.about(held);
    this.grip = { held, spread, far: 2 * this.off(held) };
    this.rig.turns = false;
  }

  private moved(e: PointerEvent): void {
    if (!this.down.has(e.pointerId) || !this.on.free()) return;
    this.down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { grip } = this;
    if (!grip) return this.on.hold();
    const { x, y, spread } = this.middle();
    if (spread !== grip.spread) {
      const off = this.off(grip.held);
      this.nearer(grip.held, Math.log(spread / grip.spread));
      grip.far *= this.off(grip.held) / off;
    }
    grip.spread = spread;
    this.follow(grip, this.aim.ray(x, y));
  }

  /** Along the floor, until what is held is under the pointer again. */
  private follow({ held, far }: Grip, { from, dir }: ReturnType<Aim['ray']>): void {
    const now = this.rig.look(), along = (held.z - from[2]) / dir[2], t = along > 0 && along < far ? along : far;
    now.target.x += held.x - from[0] - t * dir[0];
    now.target.y += held.y - from[1] - t * dir[1];
    this.rig.put(now);
  }

  private lifted(e: PointerEvent): void {
    if (!this.down.delete(e.pointerId)) return;
    this.grip = null;
    // The finger left of two does nothing more, but for looking down, where one finger moves the view.
    if (this.down.size && this.rig.down !== null) this.take();
    this.rig.turns = !this.down.size;
  }

  private middle(): { x: number; y: number; spread: number } {
    const [a, b = a] = this.down.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1) };
  }
}
