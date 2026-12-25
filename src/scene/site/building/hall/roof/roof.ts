/** The roof of a hall as it is seen from below: its sheet, the panes in it, and the purlins under it. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { type HallSet, THICK, rise } from '../../../../../core/site/building/parts/shell';
import { PAINT } from '../../../paints';
import { block, merged, moving } from '../../../shapes';
import { Faces, type Hole } from '../faces';
import { SKIN, ribbed, steelSkin } from '../made-of/skins';
import { openings } from './daylight';
import { PURLIN, drawFrames } from './frames';
import { drawLamps } from './lamps';

/** How thick it is where it is cut through (m). */
const DEEP = 0.2;

export function drawRoof(set: HallSet): THREE.Group {
  const g = new THREE.Group(), half = set.width / 2, [x, y] = [set.length / 2 + THICK, half + THICK], steps = set.type === 'hangar' ? 24 : 2;
  const over = (v: number) => set.height + rise(set, v), lights = openings(set), faces = () => new Faces(set);
  const across = [-y, ...Array.from({ length: steps + 1 }, (_, i) => -half + (set.width * i) / steps), y];
  // Whoever looks up at it with +x to the right has -y before them.
  const at = (u: number, v: number): Vec3 => [u, -v, over(v)];
  const sheet = faces().face(at, [-x, x], across, lights), panes = faces(), cut = faces();
  for (const l of lights) panes.face((u, v) => [u, -v, over(v) + 0.05], [l.from, l.to], [l.low, ...across.filter((v) => v > l.low && v < l.high), l.high]);
  for (let i = 1; i < across.length; i++) for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [across[i], across[i - 1]] : [across[i - 1], across[i]];
    cut.piece([[s * x, a, over(a)], [s * x, b, over(b)], [s * x, b, over(b) + DEEP], [s * x, a, over(a) + DEEP]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  for (const s of [-1, 1]) cut.piece([[s * x, s * y, over(y)], [-s * x, s * y, over(y)], [-s * x, s * y, over(y) + DEEP], [s * x, s * y, over(y) + DEEP]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  g.add(...[sheet.mesh(ribbed('#eceeef', 0.25)), panes.mesh(SKIN.daylight()), cut.mesh(SKIN.cut())].map(moving));

  const purlins = 2 * Math.round(set.width / 3.4), steel = steelSkin(set.type);
  for (let i = 0; i <= purlins; i++) {
    const v = Math.min(Math.max(-half + (set.width * i) / purlins, 0.06 - half), half - 0.06);
    if (lights.some((l) => l.to - l.from > 2 && v > l.low - 0.1 && v < l.high + 0.1)) continue;
    const o = block(g, [set.length, 0.06, PURLIN], steel, 0, v, over(v) - PURLIN);
    o.rotation.x = Math.atan2(over(v + 0.05) - over(v - 0.05), 0.1);
  }
  frameLights(g, lights, over);
  g.add(moving(drawFrames(set)), moving(drawLamps(set)));
  return merged(g);
}

/** Bars that hold the panes, and the edge round them. */
function frameLights(g: THREE.Group, lights: readonly Hole[], over: (v: number) => number): void {
  const m = PAINT.panel(), thin = 0.04;
  for (const { from, to, low, high } of lights) {
    const long = to - from, n = Math.max(1, Math.round(long / 1.2));
    for (const v of low < 0 && high > 0 ? [low, 0, high] : [low, high]) block(g, [long, thin, 0.07], m, (from + to) / 2, v, over(v) - 0.02);
    for (let i = 0; i <= n; i++) for (const [a, b] of low < 0 && high > 0 ? [[low, 0], [0, high]] : [[low, high]]) {
      if (long < 2 && i % n) continue;
      const mid = (a + b) / 2, o = block(g, [thin, Math.hypot(b - a, over(b) - over(a)), 0.05], m, from + (long * i) / n, mid, (over(a) + over(b)) / 2 - 0.02);
      o.rotation.x = Math.atan2(over(b) - over(a), b - a);
    }
  }
}
