/** Pilot's hold on a humanoid's hands: canned moves, or one hand at a time steered by the keys and the pad, over the swing of its walk. */
import { type Vec3, add, scale } from '../../../../core/math/linear/vec';
import type { Viewport } from '../../../../scene/viewport/viewport';
import { bodyFor } from '../../../robots/body';
import type { RobotSession } from '../../../robots/session';
import type { RunState } from '../arm/state';
import type { PilotRig } from '../ground/rig';
import type { PilotInput } from '../input';
import { type HandAction, blendOf, handActions } from './actions';
import { Hands, type Side } from './hands';
import { HandProps } from './props';
import { HandTools } from './tools';

export interface HandState extends RunState {
  side: Side;
  closed: boolean;
  fingers: boolean;
  holding: string | null;
  /** What keeps it from taking a part, or from laying it down. */
  why?: string | null;
  /** Off the swing of the walk. */
  moved: boolean;
}

export class HandPilot {
  private hands: ReturnType<typeof handActions> = null;
  private act: { action: HandAction; t: number } | null = null;
  /** Hands driven directly (humanoids): targets nudged by keys or the pad, and a grip. */
  private handCtl: Hands | null = null;
  private readonly props: HandProps;
  /** What runs on them; it has its turn once the robot stands where a frame will draw it. */
  readonly tools: HandTools;

  constructor(viewport: Viewport, private readonly input: PilotInput, private readonly changed: () => void) {
    this.props = new HandProps(viewport);
    this.tools = new HandTools(viewport, changed);
  }

  enter(s: RobotSession, rig: PilotRig): void {
    this.hands = s.category === 'humanoid' && rig.drive.kind === 'legs' ? handActions(s, rig.ready, bodyFor(s)) : null;
    this.handCtl = this.hands ? new Hands(s, this.hands.frame) : null;
    if (this.handCtl) this.tools.enter(s, this.handCtl);
    this.act = null;
  }

  /** The robot in control has no hands to move. */
  forget(): void {
    this.hands = this.handCtl = this.act = null;
  }

  /** Let go of everything. */
  exit(): void {
    this.tools.exit();
    for (const side of [0, 1] as Side[]) {
      this.props.letGo(side, true);
      const h = this.handCtl, grip = h?.grip(side);
      if (!h || !grip) continue;
      h.closed[side] = false;
      [h.gaps[side], h.goals[side]] = [grip.rest, grip.max];
      h.shape(side);
    }
  }

  /** Hand moves on offer while piloting (humanoids). */
  actions(): HandAction[] {
    return this.hands?.actions ?? [];
  }

  playing(): string | null {
    return this.act?.action.id ?? null;
  }

  play(id: string): void {
    const action = this.actions().find((a) => a.id === id);
    if (!action) return;
    this.act = { action, t: 0 };
    this.changed();
  }

  /** The hand the controls move, whether it grips, and whether the hands are off their swing. */
  state(): HandState | null {
    const h = this.handCtl;
    return h && {
      side: h.side, closed: h.closed[h.side], fingers: !!h.grip(h.side), holding: this.props.held[h.side]?.label ?? null, why: this.props.why[h.side],
      moved: !!(h.targets[0] || h.targets[1]),
      ...this.tools.state(h.side),
    };
  }

  setHand(side: Side): void {
    if (!this.handCtl) return;
    this.handCtl.side = side;
    this.changed();
  }

  /** On to the other hand. */
  swap(): void {
    if (this.handCtl) this.setHand(this.handCtl.side === 0 ? 1 : 0);
  }

  /** Close the hand or open it; a tool that runs starts or stops. */
  toggleGrip(s: RobotSession, q: number[]): void {
    const h = this.handCtl;
    if (!h) return;
    if (this.tools.toggle(h.side)) return this.changed();
    const side = h.side, grip = h.grip(side);
    if (h.closed[side] && !this.props.letGo(side)) return this.changed();
    h.closed[side] = !h.closed[side];
    const width = h.closed[side] ? this.props.grab(s, h, q, side) : null;
    if (grip) h.goals[side] = h.closed[side] ? width ?? grip.min : grip.max;
    this.changed();
  }

  rest(): void {
    this.handCtl?.reset();
    this.changed();
  }

  /** Keep what they hold on them. */
  follow(s: RobotSession, q: number[]): void {
    if (this.handCtl) this.props.follow(s, this.handCtl, q);
  }

  /** Move them on by a frame; true when they have something to do. */
  step(q: number[], dt: number): boolean {
    const act = this.act;
    if (act && (act.t += dt) >= act.action.period) this.act = null;
    const ctl = this.handCtl, nudge = this.input.hand();
    if (ctl && (nudge[0] || nudge[1] || nudge[2])) {
      ctl.move(q, nudge, dt, this.input.fast ? 0.45 : 0.22);
      if (this.props.held[ctl.side]) this.props.why[ctl.side] = null;
      // Taking a hand over ends a canned move.
      if (act && act.t > 0.2) this.act = null;
    }
    const steering = !!ctl && (!!ctl.targets[0] || !!ctl.targets[1] || ctl.moving);
    return !!act || steering;
  }

  /** Where a limb's hand goes: to its own target, else along with the move being played, else as it swings `free`. */
  point(limb: number, free: Vec3): Vec3 {
    const { hands, act } = this;
    const hand = limb === hands?.frame.left.limb ? 0 : limb === hands?.frame.right.limb ? 1 : null;
    if (hand === null) return free;
    const own = this.handCtl?.targets[hand];
    if (own) return own;
    if (!act) return free;
    const u = Math.min(act.t / act.action.period, 1), k = blendOf(u), move = act.action.at(u)[hand];
    return move ? add(scale(free, 1 - k), scale(move, k)) : free;
  }

  get working(): boolean {
    return !!this.act || !!this.handCtl?.targets[0] || !!this.handCtl?.targets[1];
  }

  /** Joints the IK leaves alone: the torso holds still while the hands work, as in the presets. */
  fixed(): Set<number> {
    return new Set(this.working && this.hands ? this.hands.frame.shared : []);
  }

  fingers(dt: number): void {
    if (!this.handCtl) return;
    this.handCtl.fingers(dt);
    this.props.push(this.handCtl);
  }

  /** Remember what a step changes; calling the result takes it back. */
  snapshot(): () => void {
    const { handCtl } = this, act = this.act && { ...this.act };
    const hands = handCtl && { targets: [...handCtl.targets], gaps: [...handCtl.gaps] };
    return () => {
      this.act = act;
      if (!handCtl) return;
      Object.assign(handCtl.targets, hands!.targets);
      Object.assign(handCtl.gaps, hands!.gaps);
      handCtl.shape(0);
      handCtl.shape(1);
      this.props.push(handCtl);
    };
  }
}
