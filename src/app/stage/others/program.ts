/** What a robot goes on doing while another is in control: its path or its motion, over its own time. */
import type { Transform } from '../../../core/math/linear/transform';
import type { MotionClip } from '../../../core/motion/types';
import { MotionPlayer } from '../../modes/motion/player';
import { lap, planOf, player } from '../../modes/trajectory/playback';
import { jointLimits } from '../../robots/focus';
import { type RobotSession, attainable } from '../../robots/session';
import type { Parked } from '../../state/types';

export interface Program {
  label: string;
  /** Seconds of its own time per second of the stage clock. */
  rate: number;
  /** Its own time as the robot in control counts it: a path starts over, a motion counts on. */
  wrap(t: number): number;
  /** The pose, and the robot's frame on its placement where a clip carries the body. */
  at(t: number): { q: number[]; body: Transform | null };
  clip: MotionClip | null;
}

/** `motion` is the player that had the robot in control; without it the clip is built, from `extras` too. */
export function programOf(s: RobotSession, p: Parked, motion?: MotionPlayer, extras?: MotionPlayer['extras']): Program | null {
  if (p.mode === 'trajectory' && p.waypoints.length > 1 && p.waypoints[0].length === s.joints.length) {
    const play = player(jointLimits(s), planOf(p)), d = p.duration;
    return { label: 'Trajectory', rate: 1, wrap: (t) => lap(t, d), at: (t) => ({ q: attainable(s, play(t).q), body: null }), clip: null };
  }
  if (p.mode !== 'motion') return null;
  if (!motion) (motion = new MotionPlayer(extras)).load(s, p.q);
  const preset = motion.presets.find((x) => x.id === p.motion.preset);
  const clip = preset && !preset.prop ? motion.ensure(s, preset.id, p.motion.size, p.q) : null;
  if (!preset || !clip) return null;
  return {
    label: preset.label,
    rate: p.motion.speed,
    wrap: (t) => Math.max(0, t),
    at: (t) => ({ q: attainable(s, clip.at(t)), body: clip.body?.(t) ?? null }),
    clip,
  };
}
