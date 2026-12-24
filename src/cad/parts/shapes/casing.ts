/** Bodies that are not round: a rounded rectangular tube along local Y in two halves that part at x = 0, and the slabs that close it. */
import * as THREE from 'three';
import { circle, plate, roundRect, thickAlongY } from './mechanical';

export interface Casing {
  /** Along x and z. */
  wide: number;
  deep: number;
  round: number;
  wall: number;
  /** Where its middle is along z. */
  back: number;
}

/** The half on the +x side, or on the other one, from y0 to y1. */
export function casingHalf({ wide, deep, round, wall, back }: Casing, y0: number, y1: number, side: 1 | -1): THREE.BufferGeometry {
  const s = new THREE.Shape(), [X, Z, r] = [wide / 2 - round, deep / 2 - round, round - wall];
  s.moveTo(0, -Z - round);
  s.absarc(X, -Z, round, -Math.PI / 2, 0, false);
  s.absarc(X, Z, round, 0, Math.PI / 2, false);
  s.lineTo(0, Z + round);
  s.lineTo(0, Z + r);
  s.absarc(X, Z, r, Math.PI / 2, 0, true);
  s.absarc(X, -Z, r, 0, -Math.PI / 2, true);
  s.lineTo(0, -Z - r);
  s.closePath();
  const g = thickAlongY(plate(s, y1 - y0, wall * 0.3));
  return (side > 0 ? g : g.rotateY(Math.PI)).translate(0, (y0 + y1) / 2, back);
}

/** A slab with the casing's outline; `bore` is the radius of a hole at the origin. */
export function casingSlab({ wide, deep, round, back }: Casing, y0: number, y1: number, bore = 0): THREE.BufferGeometry {
  const s = roundRect(new THREE.Shape(), wide, deep, round);
  if (bore) s.holes.push(circle(bore, 0, back));
  return thickAlongY(plate(s, y1 - y0, round * 0.15, 16)).translate(0, (y0 + y1) / 2, back);
}

/** An outline round two circles: one of radius `a` at the origin, one of radius `b` at `d` along -z once it is turned to lie across Y. */
export function lobes(a: number, b: number, d: number): THREE.Shape {
  const s = new THREE.Shape(), tilt = Math.asin((a - b) / d);
  s.absarc(0, 0, a, Math.PI - tilt, 2 * Math.PI + tilt, false);
  s.absarc(0, d, b, tilt, Math.PI - tilt, false);
  s.closePath();
  return s;
}
