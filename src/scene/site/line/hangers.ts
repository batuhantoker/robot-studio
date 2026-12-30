/** Draws the panel conveyor: a rail that hangs from posts in the middle of its loop, the hangers that go round on it, and the box they come out of between dark strips. */
import * as THREE from 'three';
import { BOX, type Hangers, KERB, POST, lineOf, placeOf, postsOf } from '../../../core/site/line/hangers/conveyor';
import { LOOP, onTrack } from '../../../core/site/line/hangers/track';
import type { Draw } from '../drawing';
import { PAINT, paint } from '../paints';
import { bar, block, many, merged } from '../shapes';
import { drawCarrier } from './carrier';
import { plate } from './plate';

const { r, rail } = LOOP;
/** Of the box: its walls, its plinth and its roof; and the way through its front for each side of the loop: how wide, and from where to where up (m). */
const WALL = 0.07, PLINTH = 0.12, ROOF = 0.1, WAY = { wide: 0.72, low: 0.5, high: rail + 0.16 }, STRIP = 0.09;
const COLOR = '#2f62a6';

/** From one round to another, round the end of the loop. */
function bent(parent: THREE.Group, inner: number, outer: number, z: number, h: number, m: THREE.Material): void {
  const shape = new THREE.Shape(), half = Math.PI / 2;
  shape.absarc(0, 0, outer, -half, half, false);
  if (inner) shape.absarc(0, 0, inner, half, -half, true);
  const o = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 32 }), m);
  o.position.set(-r, 0, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
}

/** So wide a strip all along the loop, `off` out of the middle of its way. */
function loop(g: THREE.Group, length: number, off: number, wide: number, z: number, h: number, m: THREE.Material): void {
  const long = length - r;
  bent(g, r + off - wide / 2, r + off + wide / 2, z, h, m);
  for (const s of [1, -1]) block(g, [long, wide, h], m, -r - long / 2, s * (r + off), z);
}

function stand(g: THREE.Group, length: number): void {
  const frame = PAINT.frame(), long = length - r;
  // An I-beam: its flanges and its web.
  loop(g, length, 0, 0.1, rail, 0.012, PAINT.alu());
  loop(g, length, 0, 0.012, rail + 0.012, 0.096, PAINT.alu());
  loop(g, length, 0, 0.1, rail + 0.108, 0.012, PAINT.alu());
  loop(g, length, KERB.out - 0.04, 0.08, 0, KERB.high, PAINT.yellow());
  bent(g, 0, r + KERB.out - 0.08, 0, 0.004, paint('#5b626b', 0.8));
  block(g, [long, 2 * (r + KERB.out - 0.08), 0.004], paint('#5b626b', 0.8), -r - long / 2);
  for (const [i, far] of postsOf(length).entries()) {
    block(g, [POST.wide, POST.wide, rail + 0.12], frame, -far);
    block(g, [0.3, 0.3, 0.02], frame, -far);
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) block(g, [0.025, 0.025, 0.035], PAINT.steel(), -far + 0.11 * x, 0.11 * y);
    block(g, [0.1, 2 * r + 0.1, 0.08], frame, -far, 0, rail + 0.12);
    for (const s of [1, -1]) bar(g, 0.025, frame, [-far, s * 0.05, rail - 0.55], [-far, s * 0.62, rail + 0.13], 10);
    if (i) continue;
    block(g, [r + 0.05, 0.1, 0.08], frame, -far + (r + 0.05) / 2, 0, rail + 0.12);
    bar(g, 0.025, frame, [-far + 0.05, 0, rail - 0.55], [-far + 0.62, 0, rail + 0.13], 10);
  }
}

function box(g: THREE.Group, length: number, long: number): void {
  const { wide, high } = BOX, panel = PAINT.panel(), top = high - ROOF, x = -length - long / 2, front = -length - WALL / 2, inner = r - WAY.wide / 2, outer = wide / 2 - r - WAY.wide / 2;
  block(g, [long - 0.06, wide - 0.06, PLINTH], PAINT.trim(), x);
  for (const s of [1, -1]) block(g, [long, WALL, top - PLINTH], panel, x, s * (wide / 2 - WALL / 2), PLINTH);
  block(g, [WALL, wide - 2 * WALL, top - PLINTH], panel, -length - long + WALL / 2, 0, PLINTH);
  block(g, [WALL, 2 * inner, top - PLINTH], panel, front, 0, PLINTH);
  block(g, [WALL, wide - 2 * WALL, WAY.low - PLINTH], panel, front, 0, PLINTH);
  block(g, [WALL, wide - 2 * WALL, top - WAY.high], panel, front, 0, WAY.high);
  for (const s of [1, -1]) {
    block(g, [WALL, outer, top - PLINTH], panel, front, s * (wide / 2 - outer / 2), PLINTH);
    for (const e of [1, -1]) block(g, [WALL + 0.03, 0.03, WAY.high - WAY.low], PAINT.trim(), front, s * r + (e * (WAY.wide - 0.03)) / 2, WAY.low);
    // Rubber strips that hang side by side, every other one a little further in.
    const n = Math.floor(WAY.wide / STRIP);
    for (let i = 0; i < n; i++) block(g, [0.006, STRIP + 0.015, rail - 0.02 - WAY.low - 0.03], paint('#23272c', 0.75), front - 0.012 * (i % 2), s * r + ((i + 0.5) / n - 0.5) * (WAY.wide - 0.06), WAY.low + 0.03);
  }
  block(g, [long, wide, ROOF], panel, x, 0, top);
  block(g, [long + 0.02, wide + 0.02, 0.04], PAINT.trim(), x, 0, top - 0.02);
  plate(g, 'Panels', COLOR, { x, y: wide / 2 });
}

export const drawHangers: Draw<{ brings: string; length: number; speed: number }, Hangers> = ({ set }) => {
  const group = new THREE.Group(), still = new THREE.Group(), { panels, pitch, box: long, end } = lineOf(set), most = Math.floor((2 * end) / pitch) + 1;
  stand(still, set.length);
  box(still, set.length, long);
  group.add(merged(still));
  const all = panels.map((what) => {
    const { geometry, material } = drawCarrier(what), some = many(group, Math.ceil(most / panels.length) + 1, geometry, material as THREE.Material, () => [0, 0, 0]);
    // Wherever they are on the loop.
    some.boundingSphere = new THREE.Sphere(new THREE.Vector3(-set.length / 2, 0, rail / 2), set.length / 2 + long + 2);
    return some;
  });
  const at = new THREE.Matrix4();
  let was = '';
  const pose = (m: Pick<Hangers, 'n' | 'rest'>) => {
    if (was === `${m.n} ${m.rest}`) return;
    was = `${m.n} ${m.rest}`;
    for (const some of all) some.count = 0;
    for (let k = Math.ceil(m.n - (end + m.rest) / pitch); placeOf(m, k, pitch) >= -end; k++) {
      const some = all[((k % panels.length) + panels.length) % panels.length], { x, y, yaw } = onTrack(placeOf(m, k, pitch));
      some.setMatrixAt(some.count++, at.makeRotationZ(yaw).setPosition(x, y, 0));
    }
    for (const some of all) some.instanceMatrix.needsUpdate = true;
  };
  pose({ n: 0, rest: 0 });
  return { group, pose };
};
