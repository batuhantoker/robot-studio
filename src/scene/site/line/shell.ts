/** Draws the closed boxes on the line: panels on a plinth, a flat roof, an opening at one end or both with a quick door before it, and what it is on either side. */
import * as THREE from 'three';
import { boxed } from '../../../core/site/line/places/box';
import { type LineSet, type Room, lengthOf, roomIn } from '../../../core/site/line/places/size';
import { drawDoorLeaf } from '../building/dock/door';
import { PAINT, glass } from '../paints';
import { bar, block, moving } from '../shapes';
import { plate } from './plate';

/** Of its walls, the plinth they stand on, and the roof (m). */
const WALL = 0.08, PLINTH = 0.12, ROOF = 0.16;
/** The panes in each side: about how far their middles are apart, how wide and high they are at the most and what is between two, how high up they begin, and how much of the side has none (m). */
const PANES = { every: 1.55, wide: 1.2, high: 0.75, post: 0.15, from: 1.05, none: 0.55 };
/** The plate with its name: so far under the top it begins, but not higher than that (m). */
const PLATE = { under: 1, most: 2.3, over: 0.2 };

/** A box as it stands on the line, and the way through its doors. */
export interface Box {
  long: number;
  wide: number;
  high: number;
  way: Room['way'];
}

export function boxOf(set: LineSet): Box {
  const { box, way } = roomIn(set);
  return { long: boxed(lengthOf(set)), ...box, way };
}

/** How high up its name begins, and its panes: from where, to where, how many and how wide. */
export function panesOf({ long, high }: Box): { name: number; from: number; to: number; many: number; every: number; wide: number } {
  const name = Math.min(PLATE.most, high - PLATE.under), from = Math.min(PANES.from, name - 0.65), across = long - PANES.none, many = Math.max(1, Math.round(across / PANES.every)), every = across / many;
  return { name, from, to: from + Math.min(PANES.high, name - PLATE.over - from), many, every, wide: Math.min(PANES.wide, every - PANES.post) };
}

/** A side with its panes, or one without. */
function side(group: THREE.Group, clear: THREE.Group, s: number, box: Box, isOpen: boolean): void {
  const { long, wide, high } = box, top = high - ROOF, y = s * (wide / 2 - WALL / 2), panel = PAINT.panel(), { many, every, from, to, wide: w } = panesOf(box), xOf = (i: number) => (i - (many - 1) / 2) * every;
  if (!isOpen) block(group, [long - 0.02, WALL, top - PLINTH], panel, 0, y, PLINTH);
  else {
    const ends = Array.from({ length: many + 1 }, (_, i) => [i ? xOf(i - 1) + w / 2 : 0.01 - long / 2, i < many ? xOf(i) - w / 2 : long / 2 - 0.01]);
    block(group, [long - 0.02, WALL, from - PLINTH], panel, 0, y, PLINTH);
    block(group, [long - 0.02, WALL, top - to], panel, 0, y, to);
    for (const [a, b] of ends) block(group, [b - a, WALL, to - from], panel, (a + b) / 2, y, from);
    for (let i = 0; i < many; i++) {
      const x = xOf(i), pane = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, to - from), glass());
      pane.position.set(x, y, (from + to) / 2);
      clear.add(pane);
      for (const z of [from, to - 0.03]) block(group, [w, WALL + 0.02, 0.03], PAINT.trim(), x, y, z);
      for (const e of [1, -1]) block(group, [0.03, WALL + 0.02, to - from], PAINT.trim(), x + e * (w / 2 - 0.015), y, from);
    }
  }
  // Where one panel ends and the next begins.
  for (let i = 0; i <= many; i++) block(group, [0.008, 0.004, top - PLINTH - 0.02], PAINT.trim(), (i - many / 2) * every, s * (wide / 2 + 0.001), PLINTH + 0.01);
}

/** The front or the back, with the way through it and the housing of the door's roll, or shut. */
function end(group: THREE.Group, e: number, { long, wide, high, way }: Box, isOpen: boolean): void {
  const top = high - ROOF, x = e * (long / 2 - WALL / 2), inner = wide - 2 * WALL, beside = (inner - way.wide) / 2, face = e * (long / 2);
  if (!isOpen) return void block(group, [WALL, inner, top - PLINTH], PAINT.panel(), x, 0, PLINTH);
  for (const s of [1, -1]) {
    block(group, [WALL, beside, top - PLINTH], PAINT.panel(), x, (s * (way.wide + beside)) / 2, PLINTH);
    block(group, [0.1, 0.1, way.high + 0.02], PAINT.frame(), face + e * 0.05, s * (way.wide / 2 + 0.05));
    for (let i = 0; i < 6; i++) block(group, [0.104, 0.104, 0.16], i % 2 ? PAINT.rubber() : PAINT.yellow(), face + e * 0.05, s * (way.wide / 2 + 0.05), 0.002 + i * 0.16);
  }
  block(group, [WALL, way.wide, top - way.high], PAINT.panel(), x, 0, way.high);
  block(group, [0.3, way.wide + 0.24, 0.34], PAINT.trim(), face + e * 0.15, 0, way.high + 0.02);
  bar(group, 0.07, PAINT.blue(), [face + e * 0.15, way.wide / 2 + 0.12, way.high + 0.2], [face + e * 0.15, way.wide / 2 + 0.34, way.high + 0.2], 20);
}

export interface Shell {
  words: string;
  color: string;
  /** Its ends that one goes through. */
  ends: readonly (1 | -1)[];
  panes: boolean;
}

/** Gives back what lifts the door at each of its ends. */
export function shell(group: THREE.Group, clear: THREE.Group, box: Box, { words, color, ends, panes }: Shell): Map<1 | -1, (up: number) => void> {
  const still = new THREE.Group(), { long, wide, high, way } = box;
  block(still, [long - 0.06, wide - 0.06, 0.01], PAINT.frame());
  for (const s of [1, -1]) {
    block(still, [long - 0.06, 0.05, PLINTH], PAINT.trim(), 0, s * (wide / 2 - 0.055));
    side(still, clear, s, box, panes);
    end(still, s, box, ends.includes(s as 1 | -1));
  }
  block(still, [long, wide, ROOF], PAINT.panel(), 0, 0, high - ROOF);
  block(still, [long + 0.02, wide + 0.02, 0.05], PAINT.trim(), 0, 0, high - ROOF - 0.02);
  plate(still, words, color, { y: wide / 2, z: panesOf(box).name, most: long - 0.1 });
  group.add(still);
  return new Map(ends.map((e) => {
    const leaf = drawDoorLeaf({ ...way, x: e * (long / 2 + 0.05), color });
    group.add(moving(leaf.group));
    return [e, leaf.lift] as const;
  }));
}
