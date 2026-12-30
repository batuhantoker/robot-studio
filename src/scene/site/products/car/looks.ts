/** What the car is made of at each step: bare steel, primer or its colour, and what stays black. */
import * as THREE from 'three';
import { colourOf } from '../../../../core/site/products/car/steps';
import { COLOURS } from '../../../../core/site/products/colours';
import { once, paint, plainly } from '../../paints';

/** Of its sheets: the colour, once it has one. */
export function skinOf(done: readonly string[]): THREE.MeshStandardMaterial {
  const colour = colourOf(done);
  if (colour) return paint(COLOURS[colour].hex, 0.24, 0.12);
  return done.includes('primed') ? paint('#8f979d', 0.72) : paint('#a7adb4', 0.4, 0.72);
}

/** Under the car, where paint is not enough against stones: coated as soon as it is primed. */
export const belowOf = (done: readonly string[]): THREE.MeshStandardMaterial => (skinOf(done) === skinOf([]) ? skinOf([]) : paint('#3a3e43', 0.9));

export const BLACK = () => paint('#17191c', 0.62);
/** Lamps and pillar covers: black as glass. */
export const GLOSS = () => paint('#0d0f12', 0.12, 0.1);
export const TYRE = () => paint('#1b1c1e', 0.88);
export const RIM = () => paint('#b9bec5', 0.3, 0.8);
/** Turned steel that has to stay clean. */
export const HUB = () => paint('#90969d', 0.36, 0.8);
/** Where a spot has been welded: burnt a little darker. */
export const BURNT = () => paint('#4b4e55', 0.5, 0.4);
export const GLUEY = () => paint('#0b0c0d', 0.35);

/** A line of light, before and after the lamps have been switched on. */
export const light = (color: string, on: boolean) =>
  on ? once(`car lamp ${color}`, () => plainly(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.3 }))) : paint(color, 0.25);

/** Dark, as the windows of small cars often are: there is nothing inside yet. */
export const glazing = (): THREE.MeshStandardMaterial =>
  once('car glass', () => new THREE.MeshStandardMaterial({ color: '#0c1216', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.86, side: THREE.DoubleSide }));
