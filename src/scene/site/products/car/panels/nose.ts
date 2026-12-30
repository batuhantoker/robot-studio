/** The front bumper with the lamps: a skin from the bonnet down, black round the intake and below, and lamps as dark as glass with a line of light. */
import type * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { nose, piece, stretch } from '../../../../../core/site/products/car/body/path';
import { WHEEL } from '../../../../../core/site/products/car/body/surface';
import { ACROSS } from '../../../../../core/site/products/car/lines/across';
import { CORNERS, LINES, arch } from '../../../../../core/site/products/car/lines/side';
import { folded, framed, rounded, shallow, tucked } from '../sheet/hems';
import { type Cut, arc, cut, net, part, straight, sunk } from '../sheet/net';
import { rim } from '../sheet/rim';
import { Sheet } from '../sheet/sheet';
import { type Coat, both, lined } from './coat';
import { lampFront } from './lamps';

const L = LINES, C = CORNERS, F = WHEEL.front;
/** Heights of the intake's edges and of the lowest one (m), and how far round it goes (degrees). */
const HIGH = 0.345, LOW = 0.172, CHIN = 0.075, WIDE = 34;
const round = (z: number, at: readonly number[], many: number): Cut => cut(stretch(...at.map((a) => nose(a, z))), many);
const line = (many: number, ...knots: readonly Vec3[]): Cut => cut(stretch(...knots), many);

export function bumperFront({ skin, black, gloss, light }: Coat): THREE.Mesh[] {
  const [s, dark, lamp, strip] = [new Sheet(), new Sheet(), new Sheet(), new Sheet()];
  // The intake's upper edge and on to the wheel arch, its lower one, and between them its side.
  const high = [round(HIGH, [0, 12, 24], 6), round(HIGH, [24, 26], 1), round(HIGH, [26, WIDE], 3)], beside = line(8, nose(WIDE, HIGH), nose(44, 0.337), nose(54, 0.324), arch(F, 25));
  const low = [round(LOW, [0, 12, 24], 6), round(LOW, [24, 30, WIDE + 2], 4)], out = [round(LOW, [WIDE + 2, 46, 56], 8), line(3, nose(56, LOW), arch(F, 2))];
  const cheek = cut(straight(C.cheek, arch(F, 25)), 6), down = arc(F, 25, 2, 3), side = cut(straight(nose(WIDE, HIGH), nose(WIDE + 2, LOW)), 4);
  const top = [cut(piece(ACROSS.lip, 0.5, 0), 6), line(1, C.eye, C.under), cut(piece(L.lid, 0, 0.25), 3), cut(piece(L.lid, 0.25, 1), 8)];
  const skins = s.panel([net({ from: top, to: [...high, beside], end: [cheek] }), net({ from: [beside, down], to: out, start: [side] })],
    [rim(folded, [...top, cheek, down]), rim(framed(dark), [...high, side]), rim(rounded, out)], [null, null]);
  lined(dark, skins);
  const under = [round(CHIN, [0, 12, 24], 6), round(CHIN, [24, 30, WIDE + 2], 4), round(CHIN, [WIDE + 2, 46, 57], 8), line(3, nose(57, CHIN), arch(F, -13))];
  dark.panel([net({ from: [...low, ...out], to: under }, 3)], [rim(tucked, [...low, ...out]), rim(shallow, under)]);
  // A dark wall in the intake, with slats before it that lean back towards their upper edge; both go on behind the skin.
  const past = (z: number, wide: number) => [round(z, [0, 12, 24], 6), round(z, [24, wide + 0.6], 4)];
  const wall = sunk(net({ from: past(HIGH + 0.03, WIDE + 3), to: past(LOW - 0.01, WIDE + 5) }, 2), 0.026), open = net({ from: past(HIGH, WIDE), to: past(LOW, WIDE + 2) }, 10), last = open.p.length - 1;
  dark.net(wall, 0.25).net(wall, 0.25, true);
  for (const j of [0, 2, 4, 6, 8]) dark.net(sunk(part(open, [0, last], [j, j + 1]), (_, v) => 0.023 - 0.014 * v), (_, v) => 0.5 + 0.7 * v);
  const eye = lampFront([0.12, 0.24, 0.42, 0.72, 1]);
  // Deeper where they go under the skin.
  lamp.net(sunk(eye, (u) => (u ? 0.004 : 0.006))).back(sunk(eye, 0.012), 0.4);
  strip.net(sunk(part(eye, [0, 15], [1, 2]), (u) => (u ? 0.0025 : 0.0048)));
  for (const at of [5, 8]) lamp.net(sunk(part(eye, [at, at + 2], [3, 4]), 0.0025), 6);
  return [...both(s, skin), ...both(dark, black), ...both(lamp, gloss), ...both(strip, light)];
}
