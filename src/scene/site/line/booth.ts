/** Draws the glass house for painting: panes in steel frames, a roof that is all lamps with air between them, and a floor of grating. */
import * as THREE from 'three';
import { GLASS } from '../../../core/site/line/places/booth';
import { WAY } from '../../../core/site/line/places/box';
import type { Draw } from '../drawing';
import { PAINT, glass, once } from '../paints';
import { block, merged } from '../shapes';

const POST = 0.1, RAIL = 0.08, WAIST = 1.1;

const lamps = () => once('booth lamps', () => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f6fbff', emissiveIntensity: 1.25, roughness: 0.4 }));

export const drawBooth: Draw<{ length: number; width: number; height: number }> = ({ set: { length, width, height } }) => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), { thick, roof, more } = GLASS, high = height - roof, open = WAY.wide + 2 * more, over = WAY.high + more, frame = PAINT.frame();
  /** A pane between posts, its middle at (x, y), along x or along y. */
  const pane = (x: number, y: number, long: number, from: number, to: number, alongX: boolean) => {
    if (long < 0.05) return;
    const o = new THREE.Mesh(new THREE.BoxGeometry(alongX ? long : 0.012, alongX ? 0.012 : long, to - from), glass());
    o.position.set(x, y, (from + to) / 2);
    seeThrough.add(o);
  };
  const post = (x: number, y: number, to = high) => block(group, [POST, POST, to], frame, x, y);
  const [ex, ey] = [length / 2 - POST / 2, width / 2 - POST / 2], bays = Math.max(2, Math.round(length / 2.1));
  for (const s of [1, -1]) {
    for (let i = 0; i <= bays; i++) post((i / bays - 0.5) * 2 * ex, s * ey);
    for (const z of [0, WAIST, high - RAIL]) block(group, [length, thick, RAIL], frame, 0, s * ey, z);
    // Up to the waist they are shut: that is where the paint falls.
    block(group, [length, 0.02, WAIST], PAINT.panel(), 0, s * ey);
    for (let i = 0; i < bays; i++) pane(((i + 0.5) / bays - 0.5) * 2 * ex, s * ey, (2 * ex) / bays - POST, WAIST + RAIL, high - RAIL, true);
  }
  for (const e of [1, -1]) {
    for (const s of [1, -1]) {
      const from = open / 2, beside = width / 2 - from, y = s * (from + beside / 2);
      post(e * ex, s * (from + POST / 2));
      for (const z of [0, WAIST, high - RAIL]) block(group, [thick, beside, RAIL], frame, e * ex, y, z);
      block(group, [0.02, beside, WAIST], PAINT.panel(), e * ex, y);
      pane(e * ex, y, beside - 2 * POST, WAIST + RAIL, high - RAIL, false);
    }
    block(group, [thick, open, RAIL], frame, e * ex, 0, over);
    block(group, [thick, open, RAIL], frame, e * ex, 0, high - RAIL);
    pane(e * ex, 0, open, over + RAIL, high - RAIL, false);
  }
  // Its roof is a frame that one looks through from above, with rows of lamps in it.
  for (const s of [1, -1]) block(group, [length, 0.12, roof], frame, 0, s * (width / 2 - 0.06), high);
  for (const e of [1, -1]) block(group, [0.12, width - 0.24, roof], frame, e * (length / 2 - 0.06), 0, high);
  const rows = Math.max(3, Math.round(width / 1.3));
  for (let i = 0; i < rows; i++) {
    const y = ((i + 0.5) / rows - 0.5) * (width - 0.3);
    block(group, [length - 0.24, 0.2, 0.07], PAINT.panel(), 0, y, high + 0.09);
    block(group, [length - 0.4, 0.15, 0.02], lamps(), 0, y, high + 0.075);
  }
  // The grating: bars over a dark pit.
  block(group, [length - 0.2, width - 0.2, 0.004], PAINT.plastic());
  const bars = Math.round((width - 0.3) / 0.25);
  for (let i = 0; i <= bars; i++) block(group, [length - 0.24, 0.03, 0.012], PAINT.steel(), 0, (i / bars - 0.5) * (width - 0.3), 0.002);
  return { group: merged(group), seeThrough: merged(seeThrough) };
};
