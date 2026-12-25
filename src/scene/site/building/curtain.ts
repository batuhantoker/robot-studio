/** Draws a light curtain: two yellow columns with a lamp on top, and the light between them as far as it gets. */
import * as THREE from 'three';
import { APART, COLUMN, type CurtainMemory, type CurtainSet, lightOf } from '../../../core/site/building/curtain';
import type { Draw } from '../drawing';
import { PAINT, once, paint } from '../paints';
import { block, drum, merged, moving } from '../shapes';
import { lamp } from './parts/lamp';
import { tube } from './parts/post';
import { LINES } from './parts/wire';

/** How thick a beam is drawn (m). */
const BEAM = 0.004;

/** A beam can't be seen; this shows where they are. */
const light = (): THREE.MeshBasicMaterial => once('light curtain', () => {
  const m = new THREE.MeshBasicMaterial({ color: '#ff2a3c', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying float vUp;\n${shader.vertexShader.replace('#include <uv_vertex>', 'vUp = uv.y;')}`;
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying float vUp;\n${LINES}\nvoid main() {`)
      .replace('#include <alphamap_fragment>', `float across;\ndiffuseColor.a = 0.05 + 0.6 * wires(vUp / ${APART.toFixed(3)}, ${(BEAM / APART).toFixed(3)}, across);`);
  };
  return m;
});

/** One post, its light side looking along +y. */
function column(parent: THREE.Object3D, tall: number, low: number, high: number): void {
  const black = PAINT.plastic(), face = COLUMN.wide / 2;
  tube(parent, [COLUMN.deep, COLUMN.wide, tall - 0.008], PAINT.yellow(), 0, 0, 0, 0.008);
  block(parent, [0.05, 0.004, high - low + 0.1], black, 0, face + 0.001, low - 0.05);
  block(parent, [0.026, 0.002, high - low + 0.02], paint('#15181c', 0.12, 0.2), 0, face + 0.0035, low - 0.01);
  tube(parent, [COLUMN.deep + 0.003, COLUMN.wide + 0.003, 0.012], black, 0, 0, tall - 0.012, 0.008);
  drum(parent, COLUMN.foot, 0.012, black, 0, 0, 0, COLUMN.foot, 40);
  for (const a of [1, 3, 5, 7]) drum(parent, 0.008, 0.008, PAINT.steel(), 0.078 * Math.cos((a * Math.PI) / 4), 0.078 * Math.sin((a * Math.PI) / 4), 0.012, 0.008, 6);
}

/** A strip for each beam, from the post on the right to as far as the beam gets. */
function beams({ width }: CurtainSet, low: number, high: number): { mesh: THREE.Mesh; reach(to: readonly number[]): void } {
  const n = Math.round((high - low) / APART), g = new THREE.BufferGeometry(), at: number[] = [], up: number[] = [], sides: number[] = [];
  for (let i = 0; i < n; i++) {
    for (const y of [-width / 2, width / 2]) for (const k of [i, i + 1]) {
      at.push(0, y, low + k * APART);
      up.push(0, k * APART);
    }
    sides.push(...[0, 2, 1, 1, 2, 3].map((k) => 4 * i + k));
  }
  g.setIndex(sides);
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(up, 2));
  const ends = g.attributes.position;
  g.computeBoundingSphere();
  return {
    mesh: new THREE.Mesh(g, light()),
    reach(to) {
      to.slice(0, n).forEach((far, i) => [2, 3].forEach((k) => ends.setY(4 * i + k, far - width / 2)));
      ends.needsUpdate = true;
    },
  };
}

export const drawCurtain: Draw<CurtainSet, CurtainMemory> = ({ set }) => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), lamps = new THREE.Group(), tall = Number(set.height), [low, high] = lightOf(set);
  for (const s of [-1, 1]) {
    const post = new THREE.Group(), y = (s * (set.width + COLUMN.wide)) / 2;
    post.position.y = y;
    post.rotation.z = s > 0 ? Math.PI : 0;
    group.add(post);
    column(post, tall, low, high);
    drum(post, 0.024, 0.014, PAINT.plastic(), 0, 0, tall);
    drum(post, 0.025, 0.006, PAINT.plastic(), 0, 0, tall + COLUMN.lamp - 0.006);
    drum(lamps, 0.022, COLUMN.lamp - 0.02, lamp('green'), 0, y, tall + 0.014);
  }
  group.add(moving(merged(lamps)));
  const [both] = lamps.children as THREE.Mesh[], { mesh, reach } = beams(set, low, high);
  seeThrough.add(mesh);
  return {
    group: merged(group),
    seeThrough,
    pose(m) {
      reach(m.reach);
      both.material = lamp(m.met.length ? 'red' : 'green');
    },
  };
};
