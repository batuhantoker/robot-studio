/** Draws the closed boxes on the line for cars: panels on a plinth, a flat roof, an opening at one end or both with a quick door before it, and what it is on either side. */
import * as THREE from 'three';
import { BOX, WAY } from '../../../core/site/line/places/box';
import { drawDoorLeaf } from '../building/dock/door';
import { PAINT, glass, once, picture } from '../paints';
import { bar, block, moving } from '../shapes';

const { long, wide, high } = BOX;
/** Of its walls, the plinth they stand on, and the roof (m). */
const WALL = 0.08, PLINTH = 0.12, ROOF = 0.16;
const TOP = high - ROOF;
/** The panes in each side: how many, their middles so far apart, and how large and high up they are (m). */
const PANES = { many: 3, every: 1.55, wide: 1.2, high: 0.75, from: 1.05 };
/** The plate with its name (m). */
const PLATE = { wide: 1.7, high: 0.36, from: 2.3 };

/** White on the colour of the box, on both of its sides, so far from its middle. */
export function plate(group: THREE.Group, words: string, color: string, x = 0, y = wide / 2): void {
  const m = once(`name plate ${words}`, () => new THREE.MeshStandardMaterial({ roughness: 0.5, map: picture(`name plate ${words}`, 1020, 216, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 1020, 216);
    g.fillStyle = '#ffffff';
    g.font = '600 128px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(words, 510, 114);
  }) }));
  for (const s of [1, -1]) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.wide, PLATE.high).rotateX(Math.PI / 2).rotateZ(s > 0 ? Math.PI : 0), m);
    o.position.set(x, s * (y + 0.013), PLATE.from + PLATE.high / 2);
    o.receiveShadow = true;
    block(group, [PLATE.wide + 0.03, 0.012, PLATE.high + 0.03], PAINT.trim(), x, s * (y + 0.006), PLATE.from - 0.015);
    group.add(o);
  }
}

/** A side with its panes, or one without. */
function side(group: THREE.Group, clear: THREE.Group, s: number, isOpen: boolean): void {
  const y = s * (wide / 2 - WALL / 2), panel = PAINT.panel(), { many, every, from } = PANES;
  if (!isOpen) block(group, [long - 0.02, WALL, TOP - PLINTH], panel, 0, y, PLINTH);
  else {
    const over = from + PANES.high, ends = Array.from({ length: many + 1 }, (_, i) => [i ? (i - 1 - (many - 1) / 2) * every + PANES.wide / 2 : 0.01 - long / 2, i < many ? (i - (many - 1) / 2) * every - PANES.wide / 2 : long / 2 - 0.01]);
    block(group, [long - 0.02, WALL, from - PLINTH], panel, 0, y, PLINTH);
    block(group, [long - 0.02, WALL, TOP - over], panel, 0, y, over);
    for (const [a, b] of ends) block(group, [b - a, WALL, PANES.high], panel, (a + b) / 2, y, from);
    for (let i = 0; i < many; i++) {
      const x = (i - (many - 1) / 2) * every, pane = new THREE.Mesh(new THREE.BoxGeometry(PANES.wide, 0.012, PANES.high), glass());
      pane.position.set(x, y, from + PANES.high / 2);
      clear.add(pane);
      for (const z of [from, over - 0.03]) block(group, [PANES.wide, WALL + 0.02, 0.03], PAINT.trim(), x, y, z);
      for (const e of [1, -1]) block(group, [0.03, WALL + 0.02, PANES.high], PAINT.trim(), x + e * (PANES.wide / 2 - 0.015), y, from);
    }
  }
  // Where one panel ends and the next begins.
  for (const x of [-1.95, -0.775, 0.775, 1.95]) block(group, [0.008, 0.004, TOP - PLINTH - 0.02], PAINT.trim(), x, s * (wide / 2 + 0.001), PLINTH + 0.01);
}

/** The front or the back, with the way through it and the housing of the door's roll, or shut. */
function end(group: THREE.Group, e: number, isOpen: boolean): void {
  const x = e * (long / 2 - WALL / 2), inner = wide - 2 * WALL, beside = (inner - WAY.wide) / 2, face = e * (long / 2);
  if (!isOpen) return void block(group, [WALL, inner, TOP - PLINTH], PAINT.panel(), x, 0, PLINTH);
  for (const s of [1, -1]) {
    block(group, [WALL, beside, TOP - PLINTH], PAINT.panel(), x, (s * (WAY.wide + beside)) / 2, PLINTH);
    block(group, [0.1, 0.1, WAY.high + 0.02], PAINT.frame(), face + e * 0.05, s * (WAY.wide / 2 + 0.05));
    for (let i = 0; i < 6; i++) block(group, [0.104, 0.104, 0.16], i % 2 ? PAINT.rubber() : PAINT.yellow(), face + e * 0.05, s * (WAY.wide / 2 + 0.05), 0.002 + i * 0.16);
  }
  block(group, [WALL, WAY.wide, TOP - WAY.high], PAINT.panel(), x, 0, WAY.high);
  block(group, [0.3, WAY.wide + 0.24, 0.34], PAINT.trim(), face + e * 0.15, 0, WAY.high + 0.02);
  bar(group, 0.07, PAINT.blue(), [face + e * 0.15, WAY.wide / 2 + 0.12, WAY.high + 0.2], [face + e * 0.15, WAY.wide / 2 + 0.34, WAY.high + 0.2], 20);
}

export interface Shell {
  words: string;
  color: string;
  /** Its ends that cars go through. */
  ends: readonly (1 | -1)[];
  panes: boolean;
}

/** Gives back what lifts the door at each of its ends. */
export function shell(group: THREE.Group, clear: THREE.Group, { words, color, ends, panes }: Shell): Map<1 | -1, (up: number) => void> {
  const still = new THREE.Group();
  block(still, [long - 0.06, wide - 0.06, 0.01], PAINT.frame());
  for (const s of [1, -1]) {
    block(still, [long - 0.06, 0.05, PLINTH], PAINT.trim(), 0, s * (wide / 2 - 0.055));
    side(still, clear, s, panes);
    end(still, s, ends.includes(s as 1 | -1));
  }
  block(still, [long, wide, ROOF], PAINT.panel(), 0, 0, TOP);
  block(still, [long + 0.02, wide + 0.02, 0.05], PAINT.trim(), 0, 0, TOP - 0.02);
  plate(still, words, color);
  group.add(still);
  return new Map(ends.map((e) => {
    const leaf = drawDoorLeaf({ wide: WAY.wide, high: WAY.high, x: e * (long / 2 + 0.05), color });
    group.add(moving(leaf.group));
    return [e, leaf.lift] as const;
  }));
}
