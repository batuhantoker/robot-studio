/** Draws a counter: a box with a slanting face to either side, on which a number stands in lit bars. */
import * as THREE from 'three';
import { COUNTER } from '../../../../core/site/belts/feeds';
import { PAINT, once, picture } from '../../paints';
import { moving, profile } from '../../shapes';

const DIGITS = 5;
/** Which of its seven bars each digit has lit: top, upper left, upper right, middle, lower left, lower right, bottom; the last one is an empty place. */
const LIT = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011', '0000000'];
const BARS = [[14, 6, 36, 9], [6, 14, 9, 40], [49, 14, 9, 40], [14, 54, 36, 9], [6, 62, 9, 40], [49, 62, 9, 40], [14, 102, 36, 9]] as const;

/** Pixels a digit is wide; it is drawn 64 wide and 128 high. */
const PX = 46;

const face = () => once('counter', () => new THREE.MeshBasicMaterial({ map: picture('digits', PX * LIT.length, 2 * PX, (g) => {
  g.scale(PX / 64, PX / 64);
  g.fillStyle = '#0b0d0f';
  g.fillRect(0, 0, 64 * LIT.length, 128);
  LIT.forEach((bars, d) => BARS.forEach(([x, y, w, h], i) => {
    g.fillStyle = bars[i] === '1' ? '#ff5340' : '#1d1414';
    g.fillRect(d * 64 + x, y + 5, w, h);
  }));
}) }));

/** Along x on z = 0, its middle at x = 0. */
export function counter(): { group: THREE.Group; show(count: number): void } {
  const group = new THREE.Group(), { long, wide, high } = COUNTER, ridge = 0.05;
  const body = profile(group, [[-wide / 2, 0], [wide / 2, 0], [wide / 2, 0.025], [ridge / 2, high], [-ridge / 2, high], [-wide / 2, 0.025]], long, PAINT.trim());
  // It is drawn out along y and lies along x.
  body.position.set(-long / 2, 0, 0);
  body.rotation.z = Math.PI / 2;
  const slant = Math.atan2(wide / 2 - ridge / 2, high - 0.025), tall = 0.092, each = 0.058, g = new THREE.BufferGeometry(), position: number[] = [], index: number[] = [];
  const uv = new THREE.Float32BufferAttribute(DIGITS * 2 * 8, 2);
  for (const side of [-1, 1]) for (let d = 0; d < DIGITS; d++) {
    // Read from the left as seen from that side, which is where x goes on the near side.
    const x = -side * (d - (DIGITS - 1) / 2) * each, a = position.length / 3;
    for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const up = 0.036 + j * tall, out = wide / 2 - (up - 0.025) * Math.tan(slant) + 0.003;
      position.push(x - side * (i * each) / 2, side * out, up);
    }
    index.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('uv', uv).setIndex(index);
  g.computeVertexNormals();
  group.add(moving(new THREE.Mesh(g, face())));
  let shown = -1;
  const show = (count: number) => {
    if (count === shown) return;
    shown = count;
    const text = String(count % 10 ** DIGITS).padStart(DIGITS, ' ');
    for (let k = 0; k < 2 * DIGITS; k++) {
      const c = text[k % DIGITS], d = c === ' ' ? 10 : Number(c), [u, v] = [d / LIT.length, (d + 1) / LIT.length];
      [[u, 0], [v, 0], [v, 1], [u, 1]].forEach(([s, t], i) => uv.setXY(4 * k + i, s, t));
    }
    uv.needsUpdate = true;
  };
  show(0);
  return { group, show };
}
