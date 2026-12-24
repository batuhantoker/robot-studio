/**
 * Pilot on a fixed arm: the tool itself is what you drive. Drag it on the stage, or jog it with the keys or the
 * stick relative to the camera; the joints follow at their own pace and stop at limits, reach, scenery and contact.
 */
import * as THREE from 'three';
import { enforceLimits } from '../../../../core/chain/limbs/limits';
import { norm, sub } from '../../../../core/math/linear/vec';
import { rotationError } from '../../../../core/motion/stepping/limb-pose';
import { type Stop, servo } from '../../../../core/solvers/ik/servo';
import { ToolHandle } from '../../../../scene/overlays/tool-handle';
import { jog } from '../../../collision/jog';
import { bodyFor } from '../../../robots/body';
import type { RobotSession } from '../../../robots/session';
import type { Studio } from '../../studio/studio';
import type { PilotInput } from '../input';
import { BaseDrive } from './base';
import { ArmCamera } from './camera';
import { ToolDrag } from './drag';
import { ToolGoal } from './goal';
import { Gripper } from './gripper';
import { armLimb, limbAfter } from './limb';
import { type ArmState, StopNote } from './state';
import { ArmTool } from './tool';

/** Joint rate (rad/s), when asked gently and when hurried or dragged. */
const RATE = 1.1;
const FAST_RATE = 2.2;

export class ArmPilot {
  private q: number[] = [];
  private homing = false;
  private readonly note: StopNote;
  private readonly tool: ArmTool;
  private readonly gripper: Gripper;
  private readonly handle: ToolHandle;
  private readonly drag: ToolDrag;
  private readonly goal: ToolGoal;
  private readonly base: BaseDrive;
  private readonly camera: ArmCamera;
  /** Tool speed (m/s), for the readout. */
  speed = 0;

  constructor(private readonly studio: Studio, private readonly input: PilotInput, private readonly changed: () => void) {
    const { store, viewport } = studio;
    this.note = new StopNote(changed);
    this.tool = new ArmTool(viewport.overlay);
    this.gripper = new Gripper(viewport, this.tool);
    this.handle = new ToolHandle();
    this.drag = new ToolDrag(viewport, this.tool, () => this.tool.toWorld(this.tool.at(this.q).p), (grabbed) => {
      if (grabbed) this.homing = false;
      changed();
    });
    this.goal = new ToolGoal(viewport, input, this.tool, this.drag);
    this.base = new BaseDrive(input, (text) => this.note.say(text));
    this.camera = new ArmCamera(viewport, this.tool);
    store.on(['focus'], (st) => {
      const { s, limb } = this.tool;
      if (s && armLimb(s, st.focus) !== limb) this.seat(s);
    });
  }

  get active(): boolean {
    return !!this.tool.s;
  }

  enter(s: RobotSession): void {
    this.q = enforceLimits(s.joints, this.studio.store.state.q);
    this.gripper.enter();
    this.studio.viewport.overlay.add(this.handle.group);
    this.seat(s);
    this.camera.frame(s, this.q);
  }

  /** Take up the focused arm from where it stands. */
  private seat(s: RobotSession): void {
    this.gripper.letGo();
    this.base.seat(s);
    this.tool.seat(s, armLimb(s, this.studio.store.state.focus), this.q, this.base.joints);
    this.gripper.seat();
    this.goal.still();
    this.homing = false;
    this.drag.drop();
    this.changed();
  }

  /** Stops driving and hands back the pose it left the arm in. */
  exit(): number[] {
    this.gripper.exit();
    this.handle.group.removeFromParent();
    this.drag.exit();
    this.camera.exit();
    this.tool.s = null;
    return this.q;
  }

  state(): ArmState {
    const { s, hold } = this.tool, { grip, closed, part } = this.gripper;
    return {
      grips: !!grip, closed, holding: part?.label ?? null, loose: this.studio.viewport.props().all().length > 0, holds: !!hold,
      arms: s ? bodyFor(s).parts.filter((p) => p.kind === 'arm').length : 0, stop: this.note.text, dragging: !!this.drag.goal, base: !!this.base.joints,
    };
  }

  /** Close on the loose part between the jaws, or let go. */
  toggleGrip(): void {
    if (this.gripper.toggle(this.q)) this.changed();
  }

  /** Back to the robot's home, at the joints' pace. */
  goHome(): void {
    if (this.tool.s) this.homing = true;
  }

  /** Turn the tool to point straight down, where it holds an orientation. */
  pointDown(): void {
    this.tool.pointDown(this.q);
  }

  /** On to the next arm. */
  nextArm(): void {
    const { s, limb } = this.tool, next = s && limbAfter(s, limb);
    if (next !== null) this.studio.store.set({ focus: next });
  }

  press(code: string): void {
    if (code === 'Space') this.toggleGrip();
    if (code === 'KeyR') this.goHome();
    if (code === 'KeyT') this.pointDown();
    if (code === 'Tab') this.nextArm();
  }

  /** The joint pose for this frame. */
  step(s: RobotSession, wall: number): number[] {
    const dt = Math.min(wall, 0.05), rate = this.input.fast || this.drag.goal ? FAST_RATE : RATE;
    const { tool, note } = this, from = tool.at(this.q);
    const goal = this.goal.next(from.p, dt);
    if (goal) this.homing = false;
    const turning = !!tool.hold && norm(rotationError(tool.hold, from.R)) > 0.004;
    let to: number[] | null = null, stop: Stop = null, surface = false;
    if (this.homing) to = this.towardHome(s, rate * dt);
    else if (goal || turning) {
      const clear = this.gripper.offScenery(goal ?? from.p, this.q);
      surface = clear.met;
      const r = servo(s.limbs[tool.limb], s.joints, this.q, { p: clear.goal, R: tool.hold ?? undefined }, { maxStep: rate * dt, point: tool.point, held: tool.held, posture: s.home });
      to = r.q;
      stop = r.stop;
    }
    const driven = this.base.drive(tool.s!, this.q, to ?? this.q, dt);
    if (driven) {
      this.homing = false;
      to = driven;
    }
    if (to) {
      const moved = jog(s, this.q, to);
      this.camera.ride(this.base.joints, this.q, moved.q);
      this.q = moved.q;
      if (moved.contact) note.say(`Touching: ${moved.contact}`);
      else if (surface) note.say('Stopped at the surface');
      else if (stop) note.sayStop(tool.s!, stop);
    }
    this.gripper.jaws(this.q, dt);
    const now = tool.at(this.q);
    this.speed += (norm(sub(now.p, from.p)) / Math.max(dt, 1e-3) - this.speed) * Math.min(1, 10 * dt);
    this.gripper.follow(this.q);
    const { overlay, stage } = this.studio.viewport, dragged = this.drag.goal;
    this.handle.place(new THREE.Vector3(...now.p), dragged && overlay.worldToLocal(dragged.clone()), stage.camera, stage.renderer.domElement.clientHeight, !!dragged || !!note.text);
    return this.q;
  }

  private towardHome(s: RobotSession, step: number): number[] {
    const { tool } = this, own = s.limbs[tool.limb].index, to = [...this.q];
    for (const i of own) if (!tool.fingers.some((g) => g.at === i)) to[i] = this.q[i] + Math.min(Math.max(s.home[i] - this.q[i], -step), step);
    if (own.every((i) => Math.abs(to[i] - s.home[i]) < 1e-3 || tool.fingers.some((g) => g.at === i))) {
      this.homing = false;
      if (tool.hold) tool.hold = tool.at(to).R;
    }
    return to;
  }
}
