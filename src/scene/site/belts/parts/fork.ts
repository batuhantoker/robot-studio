/** Draws what a merge and a split have in common: two decks that meet, narrow belts on the one from the side, rails that leave the mouth open, and legs. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DRIVE, SIDE } from '../../../../core/site/belts/belt';
import { type Fork, legsUnder } from '../../../../core/site/belts/parts/fork';
import { inner } from '../../../../core/site/belts/parts/rails';
import type { Way } from '../../../../core/site/belts/parts/ride';
import { upon } from '../../../../core/site/frames';
import { PAINT } from '../../paints';
import { bar, block, drum } from '../../shapes';
import { ROLLER, bearings, bed, between, drive, legs, running, sides } from '../belt';
import { RAIL, placed, rail } from './guides';
import { loop, oblong, sweep, swept } from './sweep';

/** From one of the narrow belts to the next, the air between two, and the radius they turn round at their ends (m). */
const PITCH = 0.065, AIR = 0.015, NOSE = 0.018;
/** The round end where the rails of the two decks meet (m). */
const CAP = 0.014;

type Ran = (m: number) => void;

/** A belt of its own on the main deck, from one place along it to another. */
export function mainBelt(group: THREE.Group, from: number, to: number, { width }: Fork, height: number): Ran {
  const belt = running(to - from - 2 * ROLLER, width);
  belt.mesh.position.set((from + to) / 2, 0, height);
  group.add(belt.mesh);
  bed(group, between(from + ROLLER, to - ROLLER, height), width);
  for (const x of [from + ROLLER, to - ROLLER]) bearings(group, x, width, height);
  return belt.ran;
}

/** Slides the ends of what was drawn from 0 to 1 along a deck to where they are, so far left of its middle. */
function cut(parts: readonly THREE.Object3D[], from: (left: number) => number, to: (left: number) => number): void {
  for (const mesh of parts as THREE.Mesh[]) {
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) position.setX(i, (position.getX(i) < 0.5 ? from : to)(position.getY(i)));
  }
}

/** The deck to the side: its frames and its narrow belts end along the main frame. Goods come in on it when it `comes`. */
function sideDeck(group: THREE.Group, { width, cross, arm, aside }: Fork, height: number, comes: boolean): Ran {
  const deck = placed(group, upon(height, cross, 0, aside)), s = Math.sin(aside), half = width / 2;
  /** Where a line so far left of its middle is `out` from the middle of the main deck. */
  const meets = (out: number) => (left: number) => (out - Math.sign(s) * left * Math.cos(aside)) / Math.abs(s);
  const edge = meets(half + SIDE), frame = new THREE.Group(), plate = new THREE.Group();
  sides(frame, between(0, 1, 0), width);
  swept(frame, between(0, 1, 0), oblong(-half, -0.075, half, -0.05), PAINT.trim());
  cut(frame.children, edge, () => arm);
  // What goods slide over from one deck to the other.
  swept(plate, between(0, 1, 0), oblong(-half, -0.006, half, -0.0015), PAINT.steel());
  cut(plate.children, meets(half + 0.002), (left) => edge(left) + 0.002);
  deck.add(frame, plate);
  bearings(deck, arm - NOSE, width, 0);
  const n = Math.max(2, Math.round(width / PITCH)), pitch = width / n, wide = (pitch - AIR) / 2, belts = running(1, 1);
  const each = Array.from({ length: n }, (_, i) => {
    const mid = (i + 0.5) * pitch - half, from = Math.max(edge(mid - wide), edge(mid + wide)) + 0.004 + NOSE;
    block(deck, [arm - 2 * NOSE - from, 2 * wide - 0.01, 0.04], PAINT.alu(), (from + arm) / 2, mid, -0.05);
    return sweep(loop(between(from, arm - NOSE, 0), NOSE), oblong(mid - wide, -0.003, mid + wide, 0));
  });
  belts.mesh.geometry.dispose();
  belts.mesh.geometry = mergeGeometries(each);
  each.forEach((g) => g.dispose());
  deck.add(belts.mesh);
  return (m) => belts.ran(comes ? -m : m);
}

/** Rails along both lanes, open where one leads into the other, with a round end between them there. */
function rails(group: THREE.Group, { ways: { main, side }, bend, rail: far, width, cross, length, arm, angle, aside }: Fork, height: number, comes: boolean): void {
  const hand = Math.sign(Math.sin(aside)), level = [0, 0] as const, slope = Math.tan(angle / 2), ends = (far + CAP) / slope, at = cross + length / 2;
  const line = (way: Way, turns: readonly [number, number], left: number, from = 0, to = way.length) => rail(group, { way, bend: turns, from, to, left, width, opens: from === 0, free: true });
  line(main, level, -hand * far);
  line(side, bend, hand * inner(width));
  if (comes) {
    line(main, level, hand * far, 0, at - ends);
    line(side, bend, -hand * far, 0, arm - ends);
  } else {
    line(main, level, hand * far, at + ends);
    line(side, bend, -hand * far, side.length - arm + ends);
  }
  const mid = ((comes ? Math.PI : 0) + aside) / 2, out = (far + CAP) / Math.sin(angle / 2), [x, y] = [cross + out * Math.cos(mid), out * Math.sin(mid)];
  drum(group, CAP, RAIL.high - RAIL.low, PAINT.plastic(), x, y, height + RAIL.low, CAP, 20);
  bar(group, 0.007, PAINT.steel(), [x, y, height - 0.01], [x, y, height + RAIL.low], 10);
}

/** A light barrier on the rail of a lane, that sees goods come up to a place. */
export function eye(group: THREE.Group, way: Way, s: number, left: number): void {
  const at = placed(group, way.at(s)), hand = Math.sign(left), y = left + hand * RAIL.thick;
  block(at, [0.026, 0.004, 0.09], PAINT.steel(), 0, y + hand * 0.022, RAIL.low - 0.006);
  for (const z of [RAIL.low + 0.01, RAIL.high - 0.012]) bar(at, 0.005, PAINT.trim(), [0, y, z], [0, y + hand * 0.028, z], 6);
  block(at, [0.02, 0.028, 0.036], PAINT.plastic(), 0, y + hand * 0.006, RAIL.high + 0.002);
  bar(at, 0.006, PAINT.red(), [0, y - hand * 0.008, RAIL.high + 0.022], [0, y - hand * 0.0095, RAIL.high + 0.022], 12);
}

/** Everything but the belts on the main deck; returns what runs on the other. */
export function drawFork(group: THREE.Group, fork: Fork, height: number, comes: boolean): Ran {
  const { width, length } = fork;
  sides(group, between(-length / 2, length / 2, height), width);
  rails(group, fork, height, comes);
  for (const at of legsUnder(fork)) legs(placed(group, at), [0], width, height - 0.12);
  drive(group, length / 2 - DRIVE.from, width, height);
  return sideDeck(group, fork, height, comes);
}
