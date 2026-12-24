/** The gripper of the arm being steered: jaws that move at their own pace, the loose part they carry, and how low that lets the tool go. */
import * as THREE from 'three';
import type { Contact } from '../../../../core/collision/hull';
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { Prop } from '../../../../scene/stage/environment';
import type { Viewport } from '../../../../scene/viewport/viewport';
import { stopper } from '../../../collision/touched';
import type { ArmTool } from './tool';

/** How far the working end stays off a surface (m). */
const SURFACE = 0.003;
/** Seconds the jaws take from fully open to shut. */
const JAWS = 0.6;

export class Gripper {
  closed = false;
  /** What it carries. */
  part: Prop | null = null;
  private gap = 0;
  private readonly grasp = new THREE.Group();

  constructor(private readonly viewport: Viewport, private readonly tool: ArmTool) {}

  get grip() {
    return this.tool.rig?.grip ?? null;
  }

  enter(): void {
    this.viewport.overlay.add(this.grasp);
  }

  /** Open, on the limb the tool was just seated on. */
  seat(): void {
    this.closed = false;
    this.gap = this.grip?.rest ?? 0;
  }

  exit(): void {
    this.letGo();
    this.closed = false;
    this.grip?.set(this.grip.rest);
    this.grasp.removeFromParent();
  }

  /** Close on the loose part between the jaws, or let go; false where there is nothing to grip with. */
  toggle(q: number[]): boolean {
    const { grip } = this;
    if (!grip) return false;
    this.closed = !this.closed;
    if (!this.closed) this.letGo();
    else {
      this.follow(q);
      const shelf = this.viewport.props();
      const part = shelf.near(this.tool.toWorld(this.tool.at(q).p), Math.max(0.015, 0.3 * grip.max));
      if (part) {
        shelf.take(part, this.grasp);
        this.part = part;
      }
    }
    return true;
  }

  letGo(): void {
    const part = this.part;
    if (!part) return;
    this.part = null;
    this.viewport.props().put(part);
  }

  /** Keep what it carries on the tool. */
  follow(q: number[]): void {
    const { R, T } = this.tool.at(q), g = this.grasp;
    g.matrix.set(R[0], R[1], R[2], T.p[0], R[3], R[4], R[5], T.p[1], R[6], R[7], R[8], T.p[2], 0, 0, 0, 1);
    g.matrix.decompose(g.position, g.quaternion, g.scale);
    g.updateMatrixWorld(true);
  }

  /** A tool stops at the top of what stands under it, a part it carries by that part's underside; open jaws go down round a loose part. */
  offScenery(goal: Vec3, q: number[]): { goal: Vec3; met: boolean } {
    const { viewport, tool, grip } = this, w = tool.toWorld(goal), from = tool.toWorld(tool.at(q).p);
    const box = new THREE.Box3();
    const loose = grip && !this.closed ? viewport.props().near(w, 0.3 * grip.max) : null;
    const under = this.part ? Math.max(from.z - box.setFromObject(this.part.object).min.z, 0) : 0;
    const top = (loose ? box.setFromObject(loose.object).min.z : viewport.supportBelow(w.x, w.y, Math.max(from.z, w.z)) + under) + SURFACE;
    if (w.z >= top) return { goal, met: false };
    w.z = top;
    return { goal: tool.toLocal(w), met: true };
  }

  /** Move the jaws on, with the finger joints of `q` that make them; returns what another robot keeps them from. */
  jaws(q: number[], dt: number): Contact | null {
    const { grip, gap: was } = this;
    if (!grip) return null;
    const size = this.part ? Math.min(this.part.size[0], this.part.size[1]) : grip.min;
    const to = this.closed ? Math.min(Math.max(size, grip.min), grip.max) : grip.rest, step = ((grip.max - grip.min) / JAWS) * dt;
    const next = was + Math.min(Math.max(to - was, -step), step), touches = () => this.tool.s?.neighbours?.(q) ?? [];
    const stops = next === was ? null : stopper(touches());
    this.open(q, next);
    const hit = stops && stops(touches());
    if (hit) this.open(q, was);
    return hit;
  }

  private open(q: number[], gap: number): void {
    this.gap = gap;
    this.grip!.set(gap);
    for (const g of this.tool.fingers) q[g.at] = g.shut + g.per * gap;
  }
}
