/** Draws the press: its frame, the ram with the upper tool, and what tells how it is doing: a gauge, the lamps of the light curtain, and the lamps on top. */
import * as THREE from 'three';
import type { PressMemory, PressSet } from '../../../core/site/machines/press';
import { LIGHT, OPEN } from '../../../core/site/machines/press/size';
import { downAt, forceAt } from '../../../core/site/machines/press/stroke';
import type { Draw } from '../drawing';
import { PAINT, once } from '../paints';
import { bar } from '../shapes';
import { windowGlass } from './cnc/door';
import { fused } from './cnc/fused';
import { slab } from './cnc/plates';
import { post, stackLight } from './cnc/stack-light';
import { GAUGE, LAMPS, panes, still } from './press/frame';
import { panel, screen } from './press/panel';
import { ram } from './press/ram';

const POST = 0.07;
const eye = (color: string) => once(`press eye ${color}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.3 }));
const CLEAR = '#2fbf6b', CROSSED = '#e2362f';

export const drawPress: Draw<PressSet, PressMemory> = () => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), light = stackLight(...LAMPS, POST), moves = ram();
  panes(seeThrough, windowGlass());
  const needle = fused('press needle', (g) => {
    slab(g, [0.0014, 0.0022], [-0.0013, 0.0013], [-0.01, GAUGE.r - 0.01], PAINT.red(), 0);
    bar(g, 0.005, PAINT.rubber(), [0.0008, 0, 0], [0.0032, 0, 0], 20);
  });
  needle.position.set(GAUGE.x, GAUGE.y, GAUGE.z);
  // One lamp near the upper end of each post.
  const x = LIGHT.x + LIGHT.post / 2, eyes = [-1, 1].map((s) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.002, 20).rotateZ(Math.PI / 2), eye(CLEAR));
    o.position.set(x + 0.0008, s * (LIGHT.half + LIGHT.post / 2), LIGHT.to - 0.03);
    return o;
  });
  group.add(fused('press', (g) => { still(g); panel(g); post(g, ...LAMPS, POST); }), screen(), moves, needle, ...eyes, ...light.lamps);
  return {
    group,
    seeThrough,
    pose(m) {
      moves.position.z = OPEN - downAt(m.t, m.cycle);
      needle.rotation.x = (0.75 - 1.5 * 0.92 * forceAt(m.t, m.cycle)) * Math.PI;
      for (const o of eyes) o.material = eye(m.crossed ? CROSSED : CLEAR);
      light.show(m.runs ? 0 : m.t > 0 ? 2 : 1);
    },
  };
};
