/** Per-limb IK targets. */
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { limbQ } from '../../../core/chain/limbs/types';
import type { Vec3 } from '../../../core/math/linear/vec';
import { targeted } from '../../../core/motion/roles';
import type { RobotSession } from '../../robots/session';
import { takes } from '../../site/work/duty';
import { acting } from '../../stage/others/parked';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';

export function withTarget(targets: (Vec3 | null)[], limb: number, point: Vec3 | null): (Vec3 | null)[] {
  const next = [...targets];
  while (next.length <= limb) next.push(null);
  next[limb] = point;
  return next;
}

/** Untargeted limbs pinned where their tool points are now, so moving one limb's target leaves the rest in place. */
export function pinAll(s: RobotSession, targets: (Vec3 | null)[], q: number[]): (Vec3 | null)[] {
  return s.limbs.map((l, i) => targets[i] ?? chainFrames(l.chain, limbQ(l, q)).tip.p);
}

/** Somebody drags a limb there; a robot at its work on the stage is taken off that. */
export function aims(store: Store<StudioState>, limb: number, point: Vec3 | null): void {
  takes(store);
  store.set({ targets: withTarget(store.state.targets, limb, point), mode: 'ik' });
}

/**
 * In IK mode untargeted limbs get a target where they are, so dragging one leaves the others in place:
 * every limb on entering the mode, only the focused one on a focus change (an untick stays free).
 */
export function pinLimbs(store: Store<StudioState>, session: RobotSession | null, s: StudioState, all: boolean): void {
  if (acting(s) !== 'ik' || !session) return;
  const pinned = pinAll(session, s.targets, s.q), own = targeted(session.limbs, s.focus);
  const targets = (all ? pinned : withTarget(s.targets, s.focus, pinned[s.focus] ?? null)).map((t, i) => (own.includes(i) ? t : null));
  if (targets.some((t, i) => t !== (s.targets[i] ?? null))) store.set({ targets });
}
