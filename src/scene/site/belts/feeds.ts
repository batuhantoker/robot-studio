/** Draws the housings goods come out of and go into: closed, with strips in the mouth, an arrow that says which way, and a lamp or a counter on the roof. */
import * as THREE from 'three';
import { COUNTER, CURTAINS, type FeedMemory, HOUSING, openOf, wideOf } from '../../../core/site/belts/feeds';
import { STRIPS } from '../../../core/site/belts/parts/strips';
import type { Draw } from '../drawing';
import { PAINT, once } from '../paints';
import { block, drum, merged, moving } from '../shapes';
import { ROLLER, bed, between, running, sides } from './belt';
import { counter } from './parts/counter';
import { strips } from './parts/strips';

const { long: LONG, mouth: MOUTH, over: OVER, wall: WALL } = HOUSING;
const PLINTH = 0.08, BAND = 0.035, ROOF = 0.05, COLLAR = 0.04;

/** A slab with round corners and soft edges, its underside at z. */
function slab(parent: THREE.Object3D, long: number, wide: number, high: number, m: THREE.Material, z: number, r = 0.025, soft = 0.008): void {
  const [x, y] = [long / 2 - r, wide / 2 - r], shape = new THREE.Shape();
  shape.absarc(x, y, r - soft, 0, Math.PI / 2).absarc(-x, y, r - soft, Math.PI / 2, Math.PI).absarc(-x, -y, r - soft, Math.PI, 1.5 * Math.PI).absarc(x, -y, r - soft, 1.5 * Math.PI, 2 * Math.PI);
  const o = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: high - 2 * soft, bevelThickness: soft, bevelSize: soft, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, soft), m);
  o.position.z = z;
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
}

/** An arrow along x, lying flat, its middle at the origin. */
function arrow(long: number, wide: number, m: THREE.Material): THREE.Mesh {
  const [x, y, head, stem] = [long / 2, wide / 2, wide * 0.62, wide * 0.17];
  const shape = new THREE.Shape([[-x, -stem], [x - head, -stem], [x - head, -y], [x, 0], [x - head, y], [x - head, stem], [-x, stem]].map(([a, b]) => new THREE.Vector2(a, b)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), m);
  mesh.receiveShadow = true;
  return mesh;
}

/** `mouth` is the side goods go through: 1 at the end of its way, -1 at the start. It stands with its middle at x = 0. */
function housing(group: THREE.Group, mouth: 1 | -1, width: number, height: number, m: THREE.Material): void {
  const wide = wideOf(width), top = height + OVER, walls = top - ROOF - BAND, r = 0.018, at = (inside: number) => mouth * (LONG / 2 - inside);
  slab(group, LONG - 0.05, wide - 0.05, PLINTH + 0.004, PAINT.plastic(), 0, 0.02, 0.002);
  slab(group, LONG, wide, ROOF, PAINT.panel(), top - ROOF);
  slab(group, LONG - 0.02, wide - 0.02, BAND + 0.01, PAINT.trim(), walls - 0.005, 0.02, 0.002);
  // The sill lies below the drum of the belt.
  const inner = wide / 2 - WALL, open = openOf(width), sill = height - 0.125;
  for (const side of [-1, 1]) {
    block(group, [LONG - 2 * r, WALL, walls - PLINTH], PAINT.panel(), 0, side * (wide / 2 - WALL / 2), PLINTH);
    for (const x of [-1, 1]) drum(group, r, walls - PLINTH, PAINT.panel(), x * (LONG / 2 - r), side * (wide / 2 - r), PLINTH, r, 20);
    if (height > 0.5) door(group, side, wide, mouth, height);
    const sign = arrow(0.56, 0.18, m);
    sign.position.set(0, side * (wide / 2 + 0.0015), height + 0.2);
    sign.rotation.x = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(sign);
    // The collar round the mouth hides the corner post behind it, and the walls inside are dark.
    block(group, [COLLAR, inner - open, walls - sill - 0.002], PAINT.trim(), at(0.002 + COLLAR / 2), (side * (inner + open)) / 2, sill);
    block(group, [LONG - WALL - 0.03, 0.002, OVER], PAINT.plastic(), at((LONG - WALL + 0.03) / 2), side * (inner - 0.002), sill);
  }
  block(group, [0.03, 2 * open, walls - height - STRIPS.up - 0.002], PAINT.trim(), at(0.017), 0, height + STRIPS.up);
  block(group, [0.03, 2 * inner, 0.03], PAINT.trim(), at(0.017), 0, sill - 0.004);
  block(group, [LONG - WALL - 0.02, 2 * inner, 0.004], PAINT.plastic(), at((LONG - WALL + 0.02) / 2), 0, sill);
  block(group, [WALL, wide - 2 * r, walls - PLINTH], PAINT.panel(), at(LONG - WALL / 2), 0, PLINTH);
  block(group, [0.002, 2 * inner, OVER], PAINT.plastic(), at(LONG - WALL - 0.002), 0, sill);
  // Under the belt the front is closed too.
  block(group, [WALL, wide - 2 * r, sill - PLINTH], PAINT.panel(), at(WALL / 2), 0, PLINTH);
}

/** The gap round a door for whoever clears a jam, its hinges and its handle. */
function door(group: THREE.Group, side: number, wide: number, mouth: 1 | -1, height: number): void {
  const y = side * (wide / 2 + 0.0005), half = 0.38, high = height - 0.28, from = 0.13;
  for (const z of [from, from + high]) block(group, [2 * half, 0.001, 0.004], PAINT.plastic(), 0, y, z);
  for (const x of [-half, half]) block(group, [0.004, 0.001, high + 0.004], PAINT.plastic(), x, y, from);
  for (const z of [0.18, 0.82]) block(group, [0.03, 0.012, 0.045], PAINT.trim(), -mouth * half, y + side * 0.005, from + high * z - 0.022);
  block(group, [0.018, 0.018, 0.1], PAINT.trim(), mouth * (half - 0.04), y + side * 0.008, from + high * 0.6);
}

const lamp = (on: string, off: string) => ({
  on: () => once(`feed lamp ${on}`, () => new THREE.MeshStandardMaterial({ color: on, emissive: on, emissiveIntensity: 1.3, roughness: 0.35 })),
  off: () => once(`feed lamp ${off}`, () => new THREE.MeshStandardMaterial({ color: off, roughness: 0.35 })),
});
const GREEN = lamp('#35c072', '#1f6b43'), AMBER = lamp('#ffab2e', '#7d5a22');

const feed = (mouth: 1 | -1): Draw<{ width: number; height: number; speed: number }, FeedMemory> => ({ set: { width, height } }) => {
  const group = new THREE.Group(), body = new THREE.Group(), wide = wideOf(width), top = height + OVER, x = mouth * (MOUTH - LONG / 2);
  // The belt ends at the mouth and just before the back.
  const from = mouth > 0 ? -LONG / 2 + WALL + 0.01 : -LONG / 2, to = from + LONG - WALL - 0.01, belt = running(to - from - 2 * ROLLER, width);
  belt.mesh.position.set((from + to) / 2, 0, height);
  const curtain = (inside: number, half: number) => {
    const c = strips(2 * half - 0.008);
    c.mesh.position.set(mouth * (LONG / 2 - inside), 0, height);
    block(body, [0.03, wide - 2 * WALL, 0.03], PAINT.trim(), c.mesh.position.x, 0, height + STRIPS.up);
    body.add(c.mesh);
    return c;
  };
  body.position.x = x;
  group.add(body);
  body.add(belt.mesh);
  const first = curtain(CURTAINS.first, openOf(width)), second = mouth > 0 ? curtain(CURTAINS.second, wide / 2 - WALL) : null, color = mouth > 0 ? PAINT.green() : PAINT.red();
  housing(body, mouth, width, height, color);
  // Its frame begins behind the collar.
  sides(body, between(from + (mouth > 0 ? 0 : COLLAR + 0.004), to - (mouth > 0 ? COLLAR + 0.004 : 0), height), width, PAINT.trim());
  bed(body, between(from + ROLLER, to - ROLLER, height), width);
  const sign = arrow(mouth > 0 ? 0.56 : 0.46, 0.2, color), pose = (m: FeedMemory, time: number) => { belt.ran(m.ran); first.pose(m, time); second?.pose(m.inner, time); };
  sign.position.set(mouth > 0 ? 0.08 : 0.24, 0, top + 0.001);
  body.add(sign);
  if (mouth < 0) {
    const count = counter();
    count.group.position.set(COUNTER.from - LONG / 2, 0, top);
    body.add(count.group);
    return { group: merged(group), pose: (m, time) => { pose(m, time); count.show(m.count); } };
  }
  drum(body, 0.036, 0.012, PAINT.trim(), -0.4, 0, top);
  const light = moving(new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 12, 0, 2 * Math.PI, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.35), GREEN.on()));
  light.position.set(-0.4, 0, top + 0.012);
  light.castShadow = true;
  body.add(light);
  return { group: merged(group), pose: (m, time) => { pose(m, time); light.material = m.wait > 0 || !m.count ? GREEN.on() : AMBER.on(); } };
};

export const drawInfeed = feed(1);
export const drawOutfeed = feed(-1);
