/** The gripper of the arm being steered: jaws that move at their own pace, the loose part they carry, and how low that lets the tool go. */
import * as THREE from 'three';
import type { Contact } from '../../../../core/collision/hull';
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { Prop } from '../../../../scene/stage/environment';
import type { Viewport } from '../../../../scene/viewport/viewport';
import { stopper } from '../../../collision/touched';
import { holdable, onlySteel, touched, wideUnder } from './cups';
import { type Fit, fitPart } from './fit';
import type { ArmState } from './state';
import { type Jaws, type Straddle, holds, straddle } from './straddle';
import type { ArmTool } from './tool';

/** How far the working end stays off a surface (m). */
const SURFACE = 0.003;
/** Seconds the jaws take from fully open to shut. */
const JAWS = 0.6;

export class Gripper {
  closed = false;
  /** What it carries. */
  part: Prop | null = null;
  /** How that lies in the tool; its fingers open from there once they let go. */
  private fit: Fit | null = null;
  private gap = 0;
  /** How far the open jaws go apart for a part they come to. */
  private wide = 0;
  /** What kept it from taking the part it closed on. */
  private why: string | null = null;
  private readonly grasp = new THREE.Group();

  constructor(private readonly viewport: Viewport, private readonly tool: ArmTool) {}

  get grip() {
    return this.tool.rig?.grip ?? null;
  }

  state(): Pick<ArmState, 'grips' | 'closed' | 'holding' | 'loose' | 'steel' | 'why'> {
    const { grip, closed, part, why, tool } = this, parts = holdable(this.viewport.props().all(), tool);
    return { grips: !!grip, closed, holding: part?.label ?? null, loose: parts.length > 0, steel: onlySteel(tool), why };
  }

  enter(): void {
    // Beside the robot, not among its overlays: ambient occlusion passes those over, and shades what is behind a part onto it.
    this.viewport.overlay.parent!.add(this.grasp);
  }

  /** Open, on the limb the tool was just seated on. */
  seat(): void {
    this.closed = false;
    this.fit = this.why = null;
    this.wide = 0;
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
      const shelf = this.viewport.props(), at = this.tool.toWorld(this.tool.at(q).p), over = this.over(at, at);
      const part = grip.takes === 'top' ? touched(shelf.all(), this.tool, q)
        : grip.takes ? (over && holds(over, at, this.gap) ? over.part : null) : shelf.near(at, Math.max(0.015, 0.3 * grip.max));
      this.why = over && over.needs > grip.max ? 'That part is too wide for it' : null;
      if (part) shelf.take(part, this.grasp);
      this.part = part;
      this.fit = part && fitPart(part.object, grip, this.tool.rig!.tool, this.gap);
    }
    return true;
  }

  /** The loose part under jaws that push a part to fit; null for other tools. */
  private over(to: THREE.Vector3, from: THREE.Vector3): Straddle | null {
    const { grip, gap, grasp: frame } = this;
    if (!grip?.takes || grip.takes === 'top') return null;
    return straddle(this.viewport.props(), { grip, gap, frame, tool: this.tool.rig!.tool } satisfies Jaws, to, from);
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
    const box = new THREE.Box3(), over = this.closed ? null : this.over(w, from), clear = !!over && over.needs <= this.gap;
    this.wide = over ? Math.min(over.needs + 0.1 * grip!.max, grip!.max) : 0;
    // A jaw beside the part would come down on it: the tool gives way sideways.
    const aside = clear && w.z < over.top ? over.aside(w) : null, blocked = !!aside && from.z < over!.top && aside.length() > 1e-3 && over!.aside(from).length() < 1e-3;
    if (aside) w.add(aside);
    const loose = grip && !grip.takes && !this.closed ? viewport.props().near(w, 0.3 * grip.max) : null;
    const under = this.part ? Math.max(from.z - box.setFromObject(this.part.object).min.z, 0) : 0;
    const beneath = () => Math.max(viewport.supportBelow(w.x, w.y, Math.max(from.z, w.z)), wideUnder(viewport, tool, goal, q, this.part));
    const top = (clear ? over.lowest : loose ? box.setFromObject(loose.object).min.z : beneath() + under) + SURFACE;
    if (w.z >= top) return { goal: aside ? tool.toLocal(w) : goal, met: blocked };
    w.z = top;
    return { goal: tool.toLocal(w), met: true };
  }

  /** Move the jaws on, with the finger joints of `q` that make them; returns what another robot keeps them from. */
  jaws(q: number[], dt: number): Contact | null {
    const { grip, gap: was } = this;
    if (!grip) return null;
    const size = this.fit?.gap ?? (this.part ? Math.min(this.part.size[0], this.part.size[1]) : grip.min);
    const to = this.closed ? Math.min(Math.max(size, grip.min), grip.max) : Math.max(grip.rest, this.wide), step = ((grip.max - grip.min) / JAWS) * dt;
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
    this.fit?.pushed(gap, !!this.part);
    for (const g of this.tool.fingers) q[g.at] = g.shut + g.per * gap;
  }
}
