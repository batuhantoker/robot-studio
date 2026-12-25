/** Pulls the tool of an arm about with the pointer: across the view when dragged, along it with Shift held or by the wheel. */
import * as THREE from 'three';
import type { Viewport } from '../../../../../scene/viewport/viewport';
import type { ArmTool } from '../tool';

/** Screen distance from the tool at which a press grabs it (px). */
const GRAB_PX = 44;
const GRAB_TOUCH_PX = 64;
/** Depth moved per wheel unit, and per pixel of a Shift-drag, as shares of the arm's length. */
const WHEEL = 0.0005;
const SHIFT_DRAG = 0.003;

interface Drag {
  id: number;
  plane: THREE.Plane;
  /** From where the pointer meets the plane to the tool, so a grab never jumps. */
  offset: THREE.Vector3;
  goal: THREE.Vector3;
  y: number;
}

export class ToolDrag {
  private drag: Drag | null = null;
  /** Depth asked for with the wheel over the tool, used up by the next step (m). */
  private push = 0;
  private hover = false;

  constructor(
    private readonly viewport: Viewport,
    private readonly tool: ArmTool,
    /** Where the tool is now, in the world. */
    private readonly at: () => THREE.Vector3,
    /** Told when it is grabbed, and when it is let go. */
    private readonly changed: (grabbed: boolean) => void,
  ) {
    const { canvas } = viewport;
    // Capture: a press on the tool must get here before the orbit controls start turning the camera.
    canvas.addEventListener('pointerdown', (e) => this.press(e), { capture: true });
    canvas.addEventListener('wheel', (e) => this.wheel(e), { capture: true, passive: false });
    addEventListener('pointermove', (e) => this.move(e));
    for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => this.release(e as PointerEvent));
  }

  /** Where the pointer wants the tool, in the world; null while nothing drags it. */
  get goal(): THREE.Vector3 | null {
    return this.drag?.goal ?? null;
  }

  /** The depth asked for with the wheel since the last call. */
  takePush(): number {
    const { push } = this;
    this.push = 0;
    return push;
  }

  /** Let go of the tool, the cursor as it was. */
  drop(): void {
    this.drag = null;
  }

  exit(): void {
    this.drag = null;
    this.viewport.canvas.style.cursor = '';
    this.hover = false;
  }

  private pixels(e: { clientX: number; clientY: number }): number {
    const { camera, renderer } = this.viewport.stage, r = renderer.domElement.getBoundingClientRect();
    const n = this.at().project(camera);
    return Math.hypot((n.x * 0.5 + 0.5) * r.width + r.left - e.clientX, (0.5 - n.y * 0.5) * r.height + r.top - e.clientY);
  }

  private grabbable(e: PointerEvent): boolean {
    return this.pixels(e) < (e.pointerType === 'mouse' ? GRAB_PX : GRAB_TOUCH_PX);
  }

  private press(e: PointerEvent): void {
    if (!this.tool.s || e.button !== 0 || !this.grabbable(e)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const { viewport } = this, normal = viewport.stage.camera.getWorldDirection(new THREE.Vector3());
    const at = this.at(), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, at);
    const hit = viewport.ray(e.clientX, e.clientY).ray.intersectPlane(plane, new THREE.Vector3()) ?? at.clone();
    this.drag = { id: e.pointerId, plane, offset: at.clone().sub(hit), goal: at, y: e.clientY };
    viewport.canvas.setPointerCapture?.(e.pointerId);
    viewport.canvas.style.cursor = 'grabbing';
    this.changed(true);
  }

  private deepen(by: number): void {
    const d = this.drag;
    if (!d) return;
    d.goal.addScaledVector(d.plane.normal, by);
    d.plane.setFromNormalAndCoplanarPoint(d.plane.normal, d.goal);
  }

  private move(e: PointerEvent): void {
    if (!this.tool.s) return;
    const d = this.drag;
    if (!d || e.pointerId !== d.id) {
      const over = !d && e.target === this.viewport.canvas && this.grabbable(e);
      if (over !== this.hover) this.viewport.canvas.style.cursor = (this.hover = over) ? 'grab' : '';
      return;
    }
    if (e.shiftKey) this.deepen((d.y - e.clientY) * SHIFT_DRAG * this.tool.length);
    else {
      const hit = this.viewport.ray(e.clientX, e.clientY).ray.intersectPlane(d.plane, new THREE.Vector3());
      if (hit) d.goal.copy(hit).add(d.offset);
    }
    d.y = e.clientY;
  }

  private release(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    this.drag = null;
    this.viewport.canvas.style.cursor = this.hover ? 'grab' : '';
    this.changed(false);
  }

  private wheel(e: WheelEvent): void {
    if (!this.tool.s || (!this.drag && !this.hover)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const by = -e.deltaY * WHEEL * this.tool.length;
    if (this.drag) this.deepen(by);
    else this.push += by;
  }
}
