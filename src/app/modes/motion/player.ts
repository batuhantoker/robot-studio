/** Holds the playing motion clip: presets for the loaded robot, rebuilt from the pose you are in. */
import { enforceLimits } from '../../../core/chain/limbs/limits';
import { pendulumMotions } from '../../../core/motion/generators/double-pendulum';
import { isPendulum } from '../../../core/robot/config/pendulum';
import { presetsFor } from '../../../core/motion/presets';
import type { MotionClip, MotionPreset } from '../../../core/motion/types';
import type { RobotSession } from '../../robots/session';
import gaits from '../../../core/motion/stepping/gaits.json';
import { footingOf } from './footing';

type Rungs = Record<string, number | null>;
const MEASURED = gaits as Record<string, Rungs>;

/** What is known of its stepping. An arm on top changes the balance, so of its base only what that can't do still holds. */
function rungsOf({ id, builtOn }: RobotSession): Rungs | undefined {
  const below = builtOn && MEASURED[builtOn];
  return below ? Object.fromEntries(Object.entries(below).filter(([, rung]) => rung === null)) : MEASURED[id];
}

const SAMPLES = 120;
const SIZES = [1, 0.8, 0.6, 0.45, 0.3, 0.2];
/** Milliseconds of rebuilding before settling for the size reached: a whole-body clip costs too much to try them all at a click. */
const BUDGET = 400;

/** The largest clip that stays clear of contact, as the default trajectory is fitted; the playback stop still guards it. */
export function clearClip(s: RobotSession, p: MotionPreset, q: number[], size: number): MotionClip {
  const c = s.collision;
  // Hands play choreography, which must not be rescaled; a pose already touching has nothing to clear.
  if (!c || s.prosthesis || c.hit(q)) return p.build(s, q, size);
  const start = performance.now();
  let clip = p.build(s, q, size);
  for (const k of SIZES) {
    if (k < 1 && performance.now() - start > BUDGET) break;
    if (k < 1) clip = p.build(s, q, size * k);
    const span = clip.period + (clip.lead ?? 0);
    const touches = Array.from({ length: SAMPLES }, (_, i) => (span * i) / SAMPLES).some((t) => c.hit(enforceLimits(s.joints, clip.at(t))));
    if (!touches) break;
  }
  return clip;
}

const keyOf = (s: RobotSession, preset: string, size: number, q: number[]) => `${s.id}|${preset}|${size.toFixed(2)}|${q.map((v) => v.toFixed(3)).join(',')}`;

export class MotionPlayer {
  presets: MotionPreset[] = [];
  clip: MotionClip | null = null;
  private built = '';

  /** `extras` are presets other controllers offer for robots they can drive, such as the Rubik's cube for a Shadow hand. */
  constructor(readonly extras: ((s: RobotSession) => MotionPreset[])[] = []) {}

  load(s: RobotSession, q: number[]): void {
    // A hand's motions come from the grasp controller, as extras.
    this.presets = [...this.offered(s, q), ...this.extras.flatMap((f) => f(s))];
    this.clip = null;
    this.built = '';
  }

  /** Go on with a clip already playing, for a robot that comes back under control. */
  adopt(s: RobotSession, preset: string, size: number, q: number[], clip: MotionClip): void {
    this.clip = clip;
    this.built = keyOf(s, preset, size, q);
  }

  /** Build once per (preset, size, starting pose); a new pose or size makes a new clip. */
  ensure(s: RobotSession, preset: string | null, size: number, q: number[]): MotionClip | null {
    const p = this.presets.find((x) => x.id === preset);
    if (!p) return (this.clip = null);
    const key = keyOf(s, p.id, size, q);
    if (key !== this.built) {
      this.built = key;
      try {
        this.clip = clearClip(s, p, q, size);
      } catch (e) {
        console.error(`motion ${p.id} for ${s.id}`, e);
        this.clip = null;
        // It cannot be played on this body, so it is not offered again.
        this.presets = this.presets.filter((x) => x !== p);
      }
    }
    return this.clip;
  }

  /** This runs while a robot opens: a motion that cannot be worked out costs that motion, never the page. */
  private offered(s: RobotSession, q: number[]): MotionPreset[] {
    try {
      if (isPendulum(s.spec)) return pendulumMotions(s.spec!);
      return s.prosthesis ? [] : presetsFor(s, q, s.category, { footing: () => footingOf(s), rungs: rungsOf(s) });
    } catch (e) {
      console.error(`motion presets for ${s.id}`, e);
      return [];
    }
  }
}
