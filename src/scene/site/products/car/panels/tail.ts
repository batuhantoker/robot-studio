/** The rear bumper with the lamps: a skin under the tailgate, black below, and lamps that meet in a band of light over the tailgate. */
import type * as THREE from 'three';
import { type Stretch, behind, piece, stretch, tail } from '../../../../../core/site/products/car/body/path';
import { WHEEL } from '../../../../../core/site/products/car/body/surface';
import { ACROSS } from '../../../../../core/site/products/car/lines/across';
import { CORNERS, LINES, arch } from '../../../../../core/site/products/car/lines/side';
import { folded, rounded, shallow, tucked } from '../sheet/hems';
import { type Cut, arc, back, cut, net, part, straight, sunk } from '../sheet/net';
import { rim } from '../sheet/rim';
import { Sheet } from '../sheet/sheet';
import { type Coat, both, lined } from './coat';
import { UNDER, lampRear } from './lamps';
import { SOLE } from './tailgate';

const L = LINES, C = CORNERS, B = WHEEL.rear;
/** Heights of the lower edge of the skin, and of the lowest one (m). */
const LOW = 0.232, CHIN = 0.09;
/** From the middle round to the wheel arch, cut under the corners of the skin's upper edge. */
const AT = [0.27, 0.46, 0.54, 0.57, 0.6, 0.63, 0.665, 0.7, 0.74, 0.78, 0.82, 0.86, 0.9, 0.935, 0.97, 1];
const round = (z: number, degrees: number): Cut => cut(stretch(...[0, 14, 28, 44, 55].map((a) => tail(a, z)), arch(B, degrees)), AT);
/** Where across a lamp its line of light runs; the band over the tailgate goes on from there. */
const LIGHT = [0.1, 0.17, 0.27, 0.6, 1];

export function bumperRear({ skin, black, gloss, light }: Coat): THREE.Mesh[] {
  const [s, dark, lamp, strip] = [new Sheet(), new Sheet(), new Sheet(), new Sheet()];
  const low = [round(LOW, 168)], top = [...back([cut(piece(ACROSS.sole, 0, 0.5), SOLE)]), ...back([cut(L.floor, 9)])];
  const heel = cut(straight(C.heel, arch(B, 155)), 5), down = arc(B, 155, 168, 2);
  lined(dark, s.panel([net({ from: top, to: low, end: [heel, down] })], [rim(folded, [...top, heel, down]), rim(rounded, low)], [null]));
  const under = [round(CHIN, 192)];
  dark.panel([net({ from: low, to: under }, 4)], [rim(tucked, low), rim(shallow, under)]);
  const eye = lampRear(LIGHT, UNDER);
  lamp.net(sunk(eye, 0.004)).back(sunk(eye, 0.012), 0.4);
  strip.net(sunk(part(eye, [0, 12], [1, 2]), 0.0025));
  const [upper, , , lower] = [0, ...LIGHT].map((t): Stretch => { const [, y, z] = L.inner(t); return stretch(behind(0, z), behind(0.35, z), behind(y - 0.003, z)); });
  const band = net({ from: [cut(upper, 8)], to: [cut(lower, 8)] }, [0.37, 0.63, 1]);
  lamp.net(sunk(band, -0.002)).back(sunk(band, -0.0006), 0.4);
  strip.net(sunk(part(band, [0, 8], [1, 2]), -0.003));
  return [...both(s, skin), ...both(dark, black), ...both(lamp, gloss), ...both(strip, light)];
}
