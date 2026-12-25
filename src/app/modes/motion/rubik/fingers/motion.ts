/** A hand working the cube: every beat solved into a short table of poses, which the clip interpolates. */
import { type Transform, compose } from '../../../../../core/math/linear/transform';
import { jointsFor } from '../../../../../core/prosthesis/motors';
import type { Beat } from '../../../../../core/rubik/timeline';
import type { HandRig } from '../rig/types';
import { poseSolver } from './poses';

const SAMPLES = 41;
const KINDS: Beat['kind'][] = ['cw', 'ccw', 'yawL', 'yawR', 'flipFar', 'flipNear', 'scramble'];

export interface HandMotion {
  /** Motor vector at `phase` of a beat. */
  at(kind: Beat['kind'], phase: number): number[];
  /** The resting grip round the cube, as motors. */
  cradle: number[];
  /** Hand frame to the model frame, for the palm as it is in `q`. */
  palm(q: number[]): Transform;
  /** Share of the moments a fingertip should be on the cube that it is, within 5 mm, over the beats solved so far. */
  reach(): number;
}

/** Solve the cradle now and each beat on first use (the rest warm up in the background). */
export function handMotion(rig: HandRig): HandMotion {
  const { map } = rig;
  const { cradle, solveAt, reach } = poseSolver(rig);
  const brushes = (a: number[], b: number[]) => [1, 2, 3, 4, 5, 6, 7, 8].some((n) => rig.touches(jointsFor(map, a.map((v, k) => v + ((b[k] - v) * n) / 8), rig.q0)));
  const tables = new Map<Beat['kind'], number[][]>();
  const table = (kind: Beat['kind']) => {
    let t = tables.get(kind);
    if (t) return t;
    t = [cradle];
    for (let i = 1; i < SAMPLES - 1; i++) {
      const u = solveAt(kind, i / (SAMPLES - 1), t[i - 1], 12);
      // Playback runs between the samples too; a step that brushes two links together holds still instead.
      t.push(brushes(t[i - 1], u) ? t[i - 1] : u);
    }
    t.push(cradle);
    // The first and last steps leave and reach the cradle on their own branch; where that brushes, glide straight
    // between the cradle and the nearest pose with a clean way to it.
    const straight = (a: number[], b: number[]) => [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].every((w) => !rig.touches(jointsFor(map, a.map((v, j) => v + (b[j] - v) * w), rig.q0)));
    const glide = (from: number, to: number) => {
      for (let i = Math.min(from, to) + 1; i < Math.max(from, to); i++) {
        const w = (i - from) / (to - from);
        t![i] = t![from].map((v, j) => v + (t![to][j] - v) * w);
      }
    };
    const end = SAMPLES - 1;
    if (brushes(t[end - 1], cradle)) for (let k = end - 2; k > 0; k--) if (straight(t[k], cradle)) { glide(k, end); break; }
    if (brushes(cradle, t[1])) for (let k = 2; k < end; k++) if (straight(cradle, t[k])) { glide(0, k); break; }
    tables.set(kind, t);
    return t;
  };
  const warm = () => {
    const next = KINDS.find((k) => !tables.has(k));
    if (next) {
      table(next);
      setTimeout(warm, 30);
    }
  };
  setTimeout(warm, 300);
  return {
    cradle,
    at(kind, phase) {
      if (kind === 'hold') return cradle;
      const t = table(kind);
      const x = Math.min(Math.max(phase, 0), 1) * (SAMPLES - 1);
      const i = Math.min(Math.floor(x), SAMPLES - 2), w = x - i;
      return t[i].map((v, k) => v + (t[i + 1][k] - v) * w);
    },
    palm: (q) => compose(rig.palmFrame(q), rig.hand),
    reach,
  };
}
