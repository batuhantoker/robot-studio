/** The screen on an inspection station: how many parts it has passed and turned down, and what it said of the last one. */
import * as THREE from 'three';
import { HOOD, edgeOf } from '../../../../core/site/machines/inspection/size';
import { PAINT, once, picture } from '../../paints';
import { drum } from '../../shapes';
import { rounded, sheet, slab } from '../cnc/plates';
import { at, beside } from './hood';

const WIDE = 0.38, HIGH = 0.29, DEEP = 0.04, LEAN = 0.2, DIGITS = 5;
/** What is lit, along the screen and up from its middle (m). */
const LIT = { wide: 0.348, high: 0.246 } as const;
const GOOD = '#37d07f', BAD = '#ff5a48', NONE = '#26404f', ROW = '#152a36';

/** Where the middle of its case is; the belt is at z = 0. */
const place = (width: number, hand: number): THREE.Vector3 => new THREE.Vector3(at(HOOD.from + 0.2), -hand * (edgeOf(width) - 0.07), HOOD.high + 0.2);

/** Something that looks at whoever stands before the station, leaning back a little: along its own x. */
function leaning(width: number, hand: number): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(place(width, hand));
  g.rotation.set(0, -LEAN, (-hand * Math.PI) / 2, 'ZYX');
  return g;
}

/** Its case, and the foot on the hood. */
export function frameOf(g: THREE.Group, width: number, hand: number): void {
  const body = leaning(width, hand), { x, y } = place(width, hand), w = WIDE / 2, h = HIGH / 2, back = y + hand * 0.045;
  g.add(body);
  sheet(body, 'x', rounded(new THREE.Shape(), [-w, w], [-h, h], 0.016), [-DEEP / 2, DEEP / 2], PAINT.trim(), 0.004);
  sheet(body, 'x', rounded(new THREE.Shape(), [0.006 - w, w - 0.006], [0.006 - h, h - 0.006], 0.012), [DEEP / 2 - 0.002, DEEP / 2 + 0.0008], PAINT.rubber(), 0);
  slab(body, [-DEEP / 2 - 0.026, -DEEP / 2 + 0.002], [-0.05, 0.05], [-0.05, 0.05], PAINT.trim(), 0.004);
  drum(g, 0.04, 0.012, PAINT.trim(), x, back, HOOD.high - 0.001);
  drum(g, 0.017, 0.21, PAINT.alu(), x, back, HOOD.high + 0.01);
  slab(g, [x - 0.024, x + 0.024], beside(hand, hand * y + 0.012, hand * back + 0.02), [HOOD.high + 0.18, HOOD.high + 0.222], PAINT.trim(), 0.004);
}

/** Behind the numbers: a tick and a cross in rings, and a bar for what it said of the last part. */
const face = () => once('inspection screen', () => new THREE.MeshBasicMaterial({ map: picture('inspection screen', 464, 328, (c) => {
  c.fillStyle = '#0e1c25';
  c.fillRect(0, 0, 464, 328);
  c.fillStyle = ROW;
  c.fillRect(16, 76, 432, 112);
  c.fillRect(16, 200, 432, 112);
  c.lineWidth = 9;
  c.lineCap = 'round';
  for (const [y, color, ways] of [[132, GOOD, [[-15, 1, -4, 13], [-4, 13, 17, -12]]], [256, BAD, [[-12, -12, 12, 12], [-12, 12, 12, -12]]]] as const) {
    c.strokeStyle = color;
    c.beginPath();
    c.arc(70, y, 34, 0, 2 * Math.PI);
    c.stroke();
    for (const [a, b, d, e] of ways) {
      c.beginPath();
      c.moveTo(70 + a, y + b);
      c.lineTo(70 + d, y + e);
      c.stroke();
    }
  }
}) }));

/** The digits and an empty place, once for each of the two numbers. */
const digits = () => once('inspection digits', () => new THREE.MeshBasicMaterial({ map: picture('inspection digits', 40 * 11, 64 * 2, (c) => {
  c.fillStyle = ROW;
  c.fillRect(0, 0, 440, 128);
  c.font = '600 58px "Helvetica Neue", Arial, sans-serif';
  c.textAlign = 'center';
  for (const [row, color] of [GOOD, BAD].entries()) {
    c.fillStyle = color;
    for (let d = 0; d < 10; d++) c.fillText(String(d), 40 * d + 20, 64 * row + 53);
  }
}) }));

const bar = (color: string) => once(`inspection bar ${color}`, () => new THREE.MeshBasicMaterial({ color }));

/** Two numbers of so many digits below each other, drawn on x = 0. */
function numbers(): { mesh: THREE.Mesh; show(all: readonly number[]): void } {
  const g = new THREE.BufferGeometry(), place = new THREE.Float32BufferAttribute(2 * DIGITS * 12, 3), uv = new THREE.Float32BufferAttribute(2 * DIGITS * 8, 2), [w, h] = [0.041, 0.0656], right = LIT.wide / 2 - 0.022;
  for (let k = 0; k < 2 * DIGITS; k++) {
    const row = Math.floor(k / DIGITS), y = right - (DIGITS - 1 - (k % DIGITS)) * w;
    [[-1, 0], [0, 0], [0, 1], [-1, 1]].forEach(([a, b], i) => place.setXYZ(4 * k + i, 0, y + a * w, (row ? -0.069 : 0.024) + (b - 0.5) * h));
  }
  g.setAttribute('position', place).setAttribute('uv', uv).setIndex(Array.from({ length: 2 * DIGITS }, (_, k) => [0, 1, 2, 0, 2, 3].map((i) => 4 * k + i)).flat());
  g.computeVertexNormals();
  let shown = '';
  const show = (all: readonly number[]) => {
    const text = all.map((n) => String(n % 10 ** DIGITS).padStart(DIGITS, ' ')).join('');
    if (text === shown) return;
    shown = text;
    [...text].forEach((c, k) => [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], i) => uv.setXY(4 * k + i, ((c === ' ' ? 10 : Number(c)) + a) / 11, (b + (k < DIGITS ? 1 : 0)) / 2)));
    uv.needsUpdate = true;
  };
  show([0, 0]);
  return { mesh: new THREE.Mesh(g, digits()), show };
}

export function screen(width: number, hand: number): { group: THREE.Group; show(passed: number, turned: number, last: '' | 'good' | 'bad'): void } {
  const group = leaning(width, hand), front = DEEP / 2 + 0.0014, all = numbers();
  const flat = (w: number, h: number, m: THREE.Material, z: number, by: number) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2).rotateX(Math.PI / 2), m);
    o.position.set(front + by, 0, z);
    group.add(o);
    return o;
  };
  flat(LIT.wide, LIT.high, face(), 0, 0);
  const said = flat(LIT.wide - 0.024, 0.034, bar(NONE), LIT.high / 2 - 0.0285, 0.0006);
  all.mesh.position.x = front + 0.0008;
  group.add(all.mesh);
  return { group, show: (passed, turned, last) => { all.show([passed, turned]); said.material = bar(last === 'good' ? GOOD : last === 'bad' ? BAD : NONE); } };
}
