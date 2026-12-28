/**
 * Steers one arm by its tool, for Pilot: after the pointer, by the keys or back home. The joints follow at their own
 * pace and stop at limits, reach, scenery and contact.
 */
import * as THREE from 'three';
import { contactText } from '../../../../core/collision/hull';
import type { Mat3 } from '../../../../core/math/linear/mat3';
import { type Vec3, norm, sub } from '../../../../core/math/linear/vec';
import { servo } from '../../../../core/solvers/ik/servo';
import { ToolHandle } from '../../../../scene/overlays/handles/tool-handle';
import { bodyFor } from '../../../robots/body';
import { raised } from '../../../robots/home/start';
import type { RobotSession } from '../../../robots/session';
import type { Studio } from '../../../studio/studio';
import type { PilotInput } from '../input';
import { ToolDrag } from './drive/drag';
import { ToolGoal } from './drive/goal';
import { type ArmMove, type Ways, carry } from './drive/move';
import { Gripper } from './grip/gripper';
import { armLimb, limbAfter } from './limb';
import { Process, wipeWithSetting } from './process';
import { type ArmState, StopNote } from './state';
import { ArmTool } from './tool';

/** Joint rate (rad/s), when asked gently and when hurried or dragged. */
const RATE = 1.1;
const FAST_RATE = 2.2;
/** How far off the place it was left at (m) a tool may swing while it turns there. */
const SPOT = 0.01;

export class ArmSteering {
  /** The pose it has the robot in. */
  q: number[] = [];
  /** Tool speed (m/s), for the readout. */
  speed = 0;
  readonly tool: ArmTool;
  private readonly note: StopNote;
  private readonly gripper: Gripper;
  private readonly process: Process;
  private readonly handle = new ToolHandle();
  private readonly drag: ToolDrag;
  private readonly goal: ToolGoal;
  /** The joints of a planar base it stands on, which the tool leaves alone. */
  private base: number[] | null = null;
  /** Where the last move left the tool; null for a turn that may find its own place. */
  private left: Vec3 | null = null;
  private moving = false;

  constructor(private readonly studio: Studio, private readonly input: PilotInput, private readonly ways: Ways, private readonly changed: () => void) {
    const { store, viewport } = studio;
    this.note = new StopNote(changed);
    this.tool = new ArmTool(viewport.overlay);
    this.gripper = new Gripper(viewport, this.tool);
    this.process = new Process(viewport, this.tool, changed);
    this.drag = new ToolDrag(viewport, this.tool, () => this.tool.toWorld(this.tool.at(this.q).p), (grabbed) => {
      if (grabbed) ways.home.stop();
      changed();
    });
    this.goal = new ToolGoal(viewport, input, this.tool, this.drag, ways.asks);
    store.on(['focus'], (st) => {
      const { s, limb } = this.tool;
      if (s && armLimb(s, st.focus) !== limb) this.seat(s);
    });
    wipeWithSetting(store, () => this.process.wipe());
  }

  get active(): boolean {
    return !!this.tool.s;
  }

  /** Take up the focused arm of a robot from where it stands; `base` are the joints of its planar base. */
  enter(s: RobotSession, q: number[], base: number[] | null = null): void {
    this.q = q;
    this.base = base;
    this.gripper.enter();
    this.studio.viewport.overlay.add(this.handle.group);
    this.seat(s);
  }

  private seat(s: RobotSession): void {
    this.gripper.letGo(true);
    this.process.stop();
    this.tool.seat(s, armLimb(s, this.studio.store.state.focus), this.q, this.base);
    this.gripper.seat(this.q);
    this.goal.still();
    [this.left, this.moving] = [null, false];
    this.ways.home.stop();
    this.drag.drop();
    this.changed();
  }

  /** Lets go of the arm and hands back the pose it left it in. */
  exit(): number[] {
    this.gripper.exit();
    this.process.exit();
    this.handle.group.removeFromParent();
    this.drag.exit();
    this.tool.s = null;
    return this.q;
  }

  state(): ArmState {
    const { s, hold } = this.tool;
    return {
      ...this.gripper.state(), ...this.process.state(), holds: !!hold, down: this.tool.down,
      arms: s ? bodyFor(s).parts.filter((p) => p.kind === 'arm').length : 0, stop: this.note.text, dragging: !!this.drag.goal, base: !!this.base,
    };
  }

  say(text: string): void {
    this.note.say(text);
  }

  /** Close on the loose part between the jaws, or let go; start or stop a tool that runs. */
  toggleGrip(): void {
    if (this.process.toggle() || this.gripper.toggle(this.q)) this.changed();
  }

  /** Back to the robot's home, at the joints' pace. */
  goHome(): void {
    const { home } = this.ways;
    // A tool still slowing down from a key would call it off again.
    if (home.clear) this.goal.still();
    if (this.tool.s) home.start();
  }

  /** Turn the tool to point straight down, square to a part it is over; once it does, a quarter round. */
  pointDown(): void {
    this.left = null;
    this.tool.pointDown(this.q, this.gripper.square(this.q));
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

  /** What the pointer, the keys or the way home ask of the joints in this frame. */
  plan(s: RobotSession, dt: number): ArmMove {
    const rate = this.input.fast || this.drag.goal ? FAST_RATE : RATE;
    const { tool, ways: { home } } = this, from = tool.at(this.q), goal = this.goal.next(from.p, dt);
    if (goal) home.stop();
    else if (this.moving) this.left = from.p;
    this.moving = !!goal;
    const turning = !home.on && tool.turning(from.R, rate * dt, !!goal);
    const move: ArmMove = { to: null, first: null, turning, stop: null, surface: false };
    if (home.on) move.to = this.homeward(s, rate * dt);
    else if (goal || turning) {
      const clear = this.gripper.offScenery(goal ?? this.left ?? from.p, this.q);
      move.surface = clear.met;
      const toward = (R: Mat3 | null, p: Vec3, damp?: number) => servo(s.limbs[tool.limb], s.joints, this.q, { p, R: R ?? undefined }, { maxStep: rate * dt, point: tool.point, held: tool.held, posture: raised(s), damp });
      const r = toward(tool.hold, clear.goal, tool.damp);
      [move.to, move.stop] = [r.q, r.stop];
      if (goal && turning) move.first = (tool.gives ? toward(tool.hold, from.p, tool.damp) : toward(from.R, clear.goal)).q;
      if (move.first && tool.aim && !tool.gives) move.to = tool.sharing(from.p, clear.goal, move.first, r.q);
      move.to = tool.above(clear.low, tool.gives ? this.q : move.first ?? this.q, move.to);
      if (!goal && this.left && norm(sub(tool.at(move.to).p, this.left)) > SPOT) move.to = move.stop = null;
    }
    return move;
  }

  /** Move the joints as far as there is room, the jaws and what they carry along with them, and say what is in the way. */
  carryOut(s: RobotSession, move: ArmMove, dt: number): void {
    const { tool, note } = this, from = tool.at(this.q).p;
    if (move.to) {
      const moved = carry(this.ways, this.tool, s, this.q, move);
      this.q = moved.q;
      if (moved.contact) this.ways.home.blocked();
      if (moved.contact) note.say(`Touching: ${moved.contact}`);
      else if (move.surface) note.say('Stopped at the surface');
      else if (move.stop) note.sayStop(s, move.stop);
    }
    const held = this.gripper.jaws(this.q, dt);
    if (held) note.say(`Touching: ${contactText(held)}`);
    this.speed += (norm(sub(tool.at(this.q).p, from)) / Math.max(dt, 1e-3) - this.speed) * Math.min(1, 10 * dt);
    this.gripper.follow(this.q);
    this.process.work(this.q, dt);
    if (tool.look(this.q)) this.changed();
  }

  /** Mark the tool, and where it is dragged to. */
  show(): void {
    const { overlay, stage } = this.studio.viewport, dragged = this.drag.goal;
    this.handle.place(new THREE.Vector3(...this.tool.at(this.q).p), dragged && overlay.worldToLocal(dragged.clone()), stage.camera, stage.renderer.domElement.clientHeight, !!dragged || !!this.note.text);
  }

  private homeward(s: RobotSession, step: number): number[] | null {
    const { tool, ways: { home } } = this, to = home.next({ ...s, home: raised(s) }, this.q, s.limbs[tool.limb].index, step);
    if (to && !home.on && tool.hold) [tool.hold, tool.aim] = [tool.at(to).R, null];
    return to;
  }
}
