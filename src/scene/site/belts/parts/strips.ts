/** Draws the strips in the mouth of a housing: they hang, lie over what passes under them, and swing back once it is through. */
import * as THREE from 'three';
import { STRIPS, type StripMemory, type Under, reachOf } from '../../../../core/site/belts/parts/strips';
import { once } from '../../paints';
import { moving } from '../../shapes';

/** Places along a strip that are bent, about how wide one is, and how thick (m). */
const ROWS = 14, WIDE = 0.085, THICK = 0.004;
/** How fast it swings (rad/s), how soon it hangs still (1/s), how much later its end follows, and when nobody sees it move any more (s). Chosen: heavy rubber rubs in its folds. */
const SWING = 6.2, REST = 4, LAG = 0.09, STILL = 1.8;
/** Dark rubber, those behind a little darker, and lighter where it was cut. */
const FACE = [new THREE.Color('#484e55'), new THREE.Color('#3a4046')], CUT = new THREE.Color('#878f97');
const rubber = () => once('strips', () => new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }));

type Spot = readonly [x: number, z: number];

/** How far it is off the upright, that long after it slid off. */
function swing(from: Under | null, seconds: number): number {
  const t = Math.max(0, seconds);
  return from ? Math.asin(Math.min(1, reachOf(from.high) / STRIPS.long)) * Math.exp(-REST * t) * Math.cos(SWING * t) : 0;
}

/** Over a good: down to its top, sagging a little, along that, and over its front edge as far as the strip goes. */
function over({ rear, front, high }: Under, from: Under | null, seconds: number): Spot[] {
  // Fallen from the good before this one, it is still stretched, and its end still swings.
  const fall = STRIPS.up - high, top = high + 0.001, near = 0.05 + 0.7 * fall, tight = from ? Math.exp(-3 * REST * seconds) : 0, end = Math.max(0, swing(from, seconds));
  const on = Math.min(Math.max(near + Math.max(0, front - near) * tight, rear), front, reachOf(high));
  const slack = Math.min(0.12, Math.max(0, STRIPS.long - Math.hypot(on, fall))) * (1 - tight), sag = [0.25, 0.5, 0.75].map((f): Spot => [f * on, STRIPS.up - f * (STRIPS.up - top) - slack * f * (1 - f)]);
  return [[0, STRIPS.up], ...sag.filter(([, z]) => z > top), [on, top], [front + 0.001, top], [front + 0.001 + Math.sin(end), top - Math.cos(end)]];
}

/** Free: a swing that dies away, bent because its end comes after. */
function free(from: Under | null, seconds: number): Spot[] {
  const spots: Spot[] = [[0, STRIPS.up]], n = 5, part = STRIPS.long / (n - 1);
  for (let i = 1; i < n; i++) {
    const angle = swing(from, seconds - (LAG * (i - 1)) / (n - 2)), [x, z] = spots[i - 1];
    spots.push([x + Math.sin(angle) * part, z - Math.cos(angle) * part]);
  }
  return spots;
}

/** Points along a line that is long enough: about evenly apart, and one at every bend, so that none is cut short. */
function along(line: readonly Spot[], n: number, long: number): Spot[] {
  const places = Array.from({ length: n }, (_, k) => (long * k) / (n - 1)), ends = [0];
  for (let i = 1; i < line.length; i++) ends.push(ends[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  for (const e of ends.slice(1, -1)) {
    const k = Math.round((e / long) * (n - 1));
    if (k > 0 && k < n - 1) places[k] = e;
  }
  return places.map((s) => {
    const i = Math.max(1, ends.findIndex((e, k) => e >= s || k === ends.length - 1)), f = (s - ends[i - 1]) / (ends[i] - ends[i - 1] || 1);
    return [line[i - 1][0] + f * (line[i][0] - line[i - 1][0]), line[i - 1][1] + f * (line[i][1] - line[i - 1][1])];
  });
}

/** Strips side by side over `wide`, fixed at x = 0 over a belt that lies at z = 0; goods push them the way of x. */
export function strips(wide: number): { mesh: THREE.Mesh; pose(m: StripMemory, time: number): void } {
  const n = Math.max(3, Math.round(wide / WIDE)), each = wide / n, g = new THREE.BufferGeometry(), index: number[] = [], color: number[] = [];
  const position = new THREE.Float32BufferAttribute(n * ROWS * 24, 3), normal = new THREE.Float32BufferAttribute(n * ROWS * 24, 3);
  // At every place eight corners: two each for the front, the back, and the cut edges right and left. The outermost edges are at the wall and stay dark.
  for (let v = 0; v < 8 * n * ROWS; v += 2) {
    const k = Math.floor(v / (8 * ROWS)), cut = (v % 8 === 4 && k > 0) || (v % 8 === 6 && k < n - 1);
    for (let i = 0; i < 2; i++) color.push(...(cut ? CUT : FACE[k % 2]).toArray());
    if (v % (8 * ROWS) < 8 * (ROWS - 1)) index.push(v, v + 8, v + 1, v + 1, v + 8, v + 9);
  }
  g.setAttribute('position', position).setAttribute('normal', normal).setAttribute('color', new THREE.Float32BufferAttribute(color, 3)).setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.1, 0, STRIPS.up / 2), wide / 2 + 0.5);
  /** Every second one lies on its neighbours, so that they lap over each other, and none is quite as long as the next. */
  const hang = (k: number, line: readonly Spot[]) => {
    const spots = along(line, ROWS, STRIPS.long - 0.004 * odd(k)), up = THICK / 2 + (k % 2 ? 0 : THICK + 0.0015), y = (k + 0.5) * each - wide / 2, half = each * 0.55;
    spots.forEach(([x, z], i) => {
      const [p, q] = [spots[Math.max(0, i - 1)], spots[Math.min(ROWS - 1, i + 1)]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (p[1] - q[1]) / l, nz = (q[0] - p[0]) / l;
      const thick = i < ROWS - 1 ? THICK / 2 : 0, v = 8 * (k * ROWS + i);
      ([[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, -1], [-1, 1], [1, 1], [1, -1]] as const).forEach(([side, face], c) => {
        position.setXYZ(v + c, x + (up + face * thick) * nx, y + side * half, z + (up + face * thick) * nz);
        normal.setXYZ(v + c, c < 4 ? face * nx : 0, c < 4 ? 0 : side, c < 4 ? face * nz : 0);
      });
    });
  };
  for (let k = 0; k < n; k++) hang(k, free(null, 0));
  const mesh = moving(new THREE.Mesh(g, rubber()));
  mesh.castShadow = mesh.receiveShadow = true;
  let still = true;
  return {
    mesh,
    pose({ under, fell }, time) {
      const rest = !under.length && !(fell && time - fell.time < STILL);
      if (rest && still) return;
      still = rest;
      for (let k = 0; k < n; k++) {
        const y = (k + 0.5) * each - wide / 2, on = (u: Under) => Math.abs(y - u.side) < u.wide / 2 + each * 0.3, good = under.find(on);
        const from = !rest && fell && on(fell) ? fell : null, since = from ? time - from.time - 0.025 * odd(k) : 0;
        hang(k, good ? over(good, from, Math.max(0, since)) : free(from, since));
      }
      position.needsUpdate = normal.needsUpdate = true;
    },
  };
}

/** 0, 1 or 2, so that neighbours differ. */
const odd = (k: number): number => (k * 5) % 3;
