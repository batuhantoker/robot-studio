/** Where a fingertip is at any phase of a beat, and whether it is on the cube: the script of a layout, played. */
import type { Vec3 } from '../../math/linear/vec';
import { type Beat, progress } from '../timeline';
import { type Key, type Script, build, hand } from './build';
import { bodyMotion } from './cube-motion';
import { A, F, type Finger, type Layout, SHADOW_LAYOUT } from './layout';

const built = new Map<string, Record<Beat['kind'], Script>>();
const scriptsFor = (layout: Layout) => {
  const key = JSON.stringify(layout);
  if (!built.has(key)) built.set(key, build(layout));
  return built.get(key)!;
};

/** How far the turning body has rotated about the palm normal (radians, counter-clockwise seen from above). */
function spin(kind: Beat['kind'], phase: number): number {
  const q = (progress(kind, phase) * Math.PI) / 2;
  return kind === 'cw' || kind === 'yawR' ? -q : kind === 'ccw' || kind === 'yawL' ? q : 0;
}

/** Where a pressing fingertip sits on a face turned by φ about the palm normal, at its fixed column (or depth). */
function slid(p: Vec3, slide: 'far' | 'side', phi: number): Vec3 {
  const c = Math.cos(phi), s = Math.sin(phi);
  if (slide === 'far') {
    const d = p[1], u = Math.min(Math.max((p[0] + d * s) / c, -A), A);
    return [u * c - d * s, u * s + d * c, p[2]];
  }
  const d = p[0], v = Math.min(Math.max((p[1] - d * s) / c, -A), A);
  return [d * c - v * s, d * s + v * c, p[2]];
}

const smooth = (x: number) => x * x * (3 - 2 * x);

function place(kind: Beat['kind'], k: Key, phase: number): Vec3 {
  if (!k.on || k.on === 'hand') return k.p;
  const at = k.frozen ?? phase;
  if (k.slide) return slid(k.p, k.slide, spin(kind, at));
  return bodyMotion(kind, at)[k.on](k.p);
}

/** The fingertip's target at `phase` of a beat, hand frame, for a hand laid out as `layout`. */
export function fingerTarget(kind: Beat['kind'], finger: Finger, phase: number, layout: Layout = SHADOW_LAYOUT): Vec3 {
  const sc = scriptsFor(layout);
  const keys = sc[kind][finger] ?? sc.hold[finger] ?? [hand([0, F, 0], 0)];
  if (phase <= keys[0].at) return place(kind, keys[0], phase);
  for (let i = 0; i + 1 < keys.length; i++) {
    const a = keys[i], b = keys[i + 1];
    if (phase > b.at) continue;
    const s = smooth((phase - a.at) / Math.max(1e-9, b.at - a.at));
    const pa = place(kind, a, phase), pb = place(kind, b, phase);
    return [0, 1, 2].map((k) => pa[k] + (pb[k] - pa[k]) * s) as Vec3;
  }
  return place(kind, keys[keys.length - 1], phase);
}

/** Whether a finger is meant to be on the cube at `phase`, pressing it or riding it as it turns. */
export function touching(kind: Beat['kind'], finger: Finger, phase: number, layout: Layout = SHADOW_LAYOUT): boolean {
  const keys = scriptsFor(layout)[kind][finger] ?? [];
  const riding = (k: Key) => (k.on === 'cube' || k.on === 'layer') && k.frozen === undefined && !k.hover;
  return keys.some((a, i) => i + 1 < keys.length && riding(a) && riding(keys[i + 1]) && phase >= a.at && phase <= keys[i + 1].at);
}
