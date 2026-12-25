/** A sliding door of a machine: a dark frame round a large window, with an upright handle at the edge it closes by. */
import * as THREE from 'three';
import { PAINT, once } from '../../paints';
import { bar } from '../../shapes';
import { rounded, sheet } from './plates';

/** Tough and a little dark, so that what is behind it stays clear and doesn't go milky. */
export const windowGlass = (): THREE.MeshStandardMaterial =>
  once('machine window', () => new THREE.MeshStandardMaterial({ color: '#0e161b', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false }));

type Span = readonly [from: number, to: number];

/** Everything along y is about the origin (m). */
export interface Leaf {
  /** Its inner side along x, and how thick it is. */
  x: number;
  thick: number;
  y: Span;
  z: Span;
  /** The window along y and up. */
  pane: readonly [Span, Span];
  /** Where its handle is along y, and its ends. */
  handle: { y: number; z: Span };
}

/** The window with an even margin round it. */
const around = ({ pane: [y, z] }: Leaf, by: number): [Span, Span] => [[y[0] - by, y[1] + by], [z[0] - by, z[1] + by]];

export function door(g: THREE.Group, leaf: Leaf): void {
  const { x, thick, handle: { y: at, z: [low, high] } } = leaf, out = x + thick, body = rounded(new THREE.Shape(), leaf.y, leaf.z, 0.02);
  body.holes.push(rounded(new THREE.Path(), ...leaf.pane, 0.016));
  sheet(g, 'x', body, [x, out], PAINT.trim(), 0.006);
  const rim = rounded(new THREE.Shape(), ...around(leaf, 0.006), 0.022);
  rim.holes.push(rounded(new THREE.Path(), ...around(leaf, -0.008), 0.012));
  sheet(g, 'x', rim, [x + 0.012, out + 0.003], PAINT.rubber(), 0.002);
  for (const h of [low + 0.03, high - 0.03]) bar(g, 0.008, PAINT.steel(), [out, at, h], [out + 0.038, at, h], 12);
  bar(g, 0.0125, PAINT.alu(), [out + 0.04, at, low], [out + 0.04, at, high], 18);
}

export function pane(g: THREE.Group, leaf: Leaf): void {
  const x = leaf.x + leaf.thick / 2;
  sheet(g, 'x', rounded(new THREE.Shape(), ...leaf.pane, 0.016), [x - 0.003, x + 0.003], windowGlass(), 0);
}
