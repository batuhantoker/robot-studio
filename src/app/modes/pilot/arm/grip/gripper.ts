/** The gripper of the arm being steered: jaws that move at their own pace, the loose part they carry, and how low that lets the tool go. */
import * as THREE from 'three';
import type { GripControl } from '../../../../../cad/parts/effectors/types';
import type { Contact } from '../../../../../core/collision/hull';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import type { Prop } from '../../../../../scene/stage/environment';
import type { Viewport } from '../../../../../scene/viewport/viewport';
import { stopper } from '../../../../collision/touched';
import { drawnJaws } from '../../../../robots/tools/drawn-jaws';
import type { ArmState } from '../state';
import type { ArmTool } from '../tool';
import { holdable, onlySteel, touched, wideUnder } from './cups';
import { type Fit, fitPart } from './fit';
import { type Straddle, holds, straddle } from './straddle';

/** How far the working end stays off a surface (m). */
const SURFACE = 0.003;
/** Seconds the jaws take from fully open to shut. */
const JAWS = 0.6;
/** A part this near the tool, as a share of the arm's length, is the one it is turned for. */
const OVER = 0.3;
/** A part is in the hand that is this near to it (m). */
const IN_HAND = 0.05;
/** This far from where there was no room there may be some (m). */
const ELSEWHERE = 0.03;

export class Gripper {
  closed = false;
  /** What it carries. */
  part: Prop | null = null;
  /** How that lies in the tool; its fingers open from there once they let go. */
  private fit: Fit | null = null;
  /** How far each gripper it has steered is open: the robot's other arms have theirs. */
  private readonly gaps = new Map<GripControl, number>();
  /** What kept it from taking the part it closed on, or from laying it down. */
  private why: string | null = null;
  /** Where on the stage there was no room for what it holds. */
  private full = new THREE.Vector3();
  private readonly grasp = new THREE.Group();

  constructor(private readonly viewport: Viewport, private readonly tool: ArmTool) {}

  get grip() {
    return this.tool.rig?.grip ?? null;
  }

  private get gap(): number {
    const { grip } = this;
    return grip ? this.gaps.get(grip) ?? grip.rest : 0;
  }

  state(): Pick<ArmState, 'grips' | 'closed' | 'holding' | 'loose' | 'steel' | 'why' | 'built'> {
    const { grip, closed, part, why, tool } = this, parts = holdable(this.viewport.props().all(), tool);
    return { grips: !!grip, closed, holding: part?.label ?? null, loose: parts.length > 0, steel: onlySteel(tool), why, built: this.viewport.site.visible };
  }

  enter(): void {
    // Beside the robot, not among its overlays: ambient occlusion passes those over, and shades what is behind a part onto it.
    this.viewport.overlay.parent!.add(this.grasp);
  }

  /** Open, on the limb the tool was just seated on, or closed on what that has from its work; one left behind stays open. */
  seat(q: number[]): void {
    const { grip, tool } = this;
    this.closed = false;
    this.fit = this.why = null;
    for (const g of this.gaps.keys()) if (g !== grip) this.gaps.set(g, (g.set(g.max), g.max));
    const { prop = null, gap } = (grip && this.viewport.props().inHand?.()) ?? {};
    if (!grip || gap === undefined) return;
    if (!this.gaps.has(grip)) this.gaps.set(grip, gap);
    if (!prop || new THREE.Box3().setFromObject(prop.object).distanceToPoint(tool.toWorld(tool.at(q).p)) > IN_HAND) return;
    this.closed = true;
    this.follow(q);
    this.takes(prop, q);
  }

  exit(): void {
    this.letGo(true);
    this.closed = false;
    for (const g of this.gaps.keys()) g.set(g.rest);
    this.gaps.clear();
    this.grasp.removeFromParent();
  }

  /** Close on the loose part between the jaws, or let go where there is room for it; false where there is nothing to grip with. */
  toggle(q: number[]): boolean {
    const { grip } = this;
    if (!grip) return false;
    if (this.closed) {
      this.closed = !this.letGo();
      this.why = this.closed ? 'No room for it here' : null;
      this.full = this.onStage();
    } else {
      this.closed = true;
      this.follow(q);
      const shelf = this.viewport.props(), at = this.tool.toWorld(this.tool.at(q).p), over = this.over(at, at);
      const part = grip.takes === 'top' ? touched(shelf.all(), this.tool, q)
        : grip.takes ? (over && holds(over, at, this.gap) ? over.part : null) : shelf.near(at, Math.max(0.015, 0.3 * grip.max));
      this.why = over && over.needs > grip.max ? 'That part is too wide for it' : null;
      this.fit = null;
      if (part) this.takes(part, q);
    }
    return true;
  }

  private takes(part: Prop, q: number[]): void {
    const { tool: { s, limb, rig } } = this, grip = rig!.grip!;
    this.viewport.props().take(part, this.grasp);
    this.part = part;
    this.fit = fitPart(part.object, grip, rig!.tool, this.gap, false, grip.swings ? drawnJaws(s!, limb, q) : undefined);
  }

  /** Which way the tool's side is to point for the part it is over: jaws close on its narrow sides, cups lie along it. Null where that is all the same. */
  square(q: number[]): Vec3 | null {
    const { grip, tool } = this, part = grip?.takes && !this.part ? this.viewport.props().near(tool.toWorld(tool.at(q).p), OVER * tool.length) : null;
    if (!part || Math.abs(part.size[0] - part.size[1]) < 0.02 * part.size[0]) return null;
    const x = new THREE.Vector3(), y = new THREE.Vector3(), longest = part.size[0] > part.size[1] ? x : y, narrow = longest === x ? y : x;
    part.object.matrixWorld.extractBasis(x, y, new THREE.Vector3());
    return tool.dirLocal((grip!.takes === 'top' ? longest : narrow).normalize());
  }

  /** The loose part under jaws that push a part to fit; null for other tools. */
  private over(to: THREE.Vector3, from: THREE.Vector3): Straddle | null {
    const { grip, gap, grasp: frame } = this;
    if (!grip?.takes || grip.takes === 'top') return null;
    return straddle(this.viewport.props(), { grip, gap, frame, tool: this.tool.rig!.tool }, to, from);
  }

  /** False where there is no room for what it holds, which it keeps unless it has to go `anyway`. */
  letGo(anyway = false): boolean {
    if (this.part && !this.viewport.props().put(this.part, anyway)) return false;
    this.part = null;
    return true;
  }

  private onStage(): THREE.Vector3 {
    return this.viewport.site.group.worldToLocal(this.grasp.getWorldPosition(new THREE.Vector3()));
  }

  /** Keep what it carries on the tool. */
  follow(q: number[]): void {
    const { R, T } = this.tool.at(q), g = this.grasp;
    g.matrix.set(R[0], R[1], R[2], T.p[0], R[3], R[4], R[5], T.p[1], R[6], R[7], R[8], T.p[2], 0, 0, 0, 1);
    g.matrix.decompose(g.position, g.quaternion, g.scale);
    g.updateMatrixWorld(true);
    // The stage it came from may have started over, or be another one.
    if (this.part && this.part.object.parent !== g) this.part = this.fit = this.why = null;
    if (this.part && this.why && this.onStage().distanceTo(this.full) > ELSEWHERE) this.why = null;
  }

  /** A tool stops at the top of what stands under it, a part it carries by that part's underside; open jaws go down round a loose part. `low` is how far down it may be there. */
  offScenery(goal: Vec3, q: number[]): { goal: Vec3; met: boolean; low: number } {
    const { viewport, tool, grip } = this, w = tool.toWorld(goal), from = tool.toWorld(tool.at(q).p);
    const box = new THREE.Box3(), over = this.closed ? null : this.over(w, from), clear = !!over && over.needs <= this.gap;
    // A jaw beside the part would come down on it: the tool gives way sideways.
    const aside = clear && w.z < over.top ? over.aside(w) : null, blocked = !!aside && from.z < over!.top && aside.length() > 1e-3 && over!.aside(from).length() < 1e-3;
    if (aside) w.add(aside);
    const loose = grip && !grip.takes && !this.closed ? viewport.props().near(w, 0.3 * grip.max) : null;
    const under = this.part ? Math.max(from.z - box.setFromObject(this.part.object).min.z, 0) : 0;
    const beneath = () => Math.max(viewport.supportBelow(w.x, w.y, Math.max(from.z, w.z)), wideUnder(viewport, tool, goal, q, this.part));
    const top = (clear ? over.lowest : loose ? box.setFromObject(loose.object).min.z : beneath() + under) + SURFACE;
    const met = w.z < top, low = tool.toLocal(w.clone().setZ(top))[2] - SURFACE / 3;
    if (met) w.z = top;
    return { goal: aside || met ? tool.toLocal(w) : goal, met: met || blocked, low };
  }

  /** Move the jaws on; returns what another robot keeps them from. */
  jaws(q: number[], dt: number): Contact | null {
    const { grip, gap: was } = this;
    if (!grip) return null;
    const size = this.fit?.gap ?? (this.part ? Math.min(this.part.size[0], this.part.size[1]) : grip.min);
    const to = this.closed ? Math.min(Math.max(size, grip.min), grip.max) : grip.max, step = ((grip.max - grip.min) / JAWS) * dt;
    const next = was + Math.min(Math.max(to - was, -step), step), touches = () => this.tool.s?.neighbours?.(q) ?? [];
    const stops = next === was ? null : stopper(touches());
    this.open(grip, next);
    const hit = stops && stops(touches());
    if (hit) this.open(grip, was);
    return hit;
  }

  private open(grip: GripControl, gap: number): void {
    this.gaps.set(grip, gap);
    grip.set(gap);
    this.fit?.pushed(gap, !!this.part);
  }
}
