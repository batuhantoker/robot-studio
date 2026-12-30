/** Roof and bonnet: one curved skin each, over a frame. */
import type * as THREE from 'three';
import { type Stretch, piece } from '../../../../../core/site/products/car/body/path';
import { ACROSS } from '../../../../../core/site/products/car/lines/across';
import { LINES } from '../../../../../core/site/products/car/lines/side';
import { FOLD, channelled, dropped, glued, hinged, shallow } from '../sheet/hems';
import { type Cuts, back, cut, mirrored, net, sunk } from '../sheet/net';
import { rim } from '../sheet/rim';
import { Sheet } from '../sheet/sheet';

const L = LINES;
/** The roof's edge is cut alike on both sheets in the channel, so that they lie on each other; that of the roof ends a little before the corners. */
const channel: Cuts = [cut(piece(L.roof, 0.01, 0.243), 4), cut(piece(L.roof, 0.243, 0.783), 7), cut(piece(L.roof, 0.783, 0.985), 3)];
export const roofCuts: Cuts = [cut(piece(L.roof, 0, 0.01), 1), ...channel, cut(piece(L.roof, 0.985, 1), 1)];
/** Across the car, for all that meets there from the windscreen to the rear window. */
export const WIDE = [0.035, 0.08, 0.15, 0.23, 0.32, 0.41, 0.5, 0.59, 0.68, 0.77, 0.85, 0.92, 0.965, 1];

export function roof(m: THREE.Material): THREE.Mesh[] {
  const s = new Sheet(), line = roofCuts;
  const start = [cut(ACROSS.header, WIDE)], end = [cut(ACROSS.back, WIDE)], [a, b] = [WIDE[0], WIDE.at(-2)!];
  // Its flanges end before the corners, where those of the sides are.
  const inner = (edge: Stretch): Cuts => [cut(piece(edge, a, b), WIDE.slice(1, -1).map((t) => (t - a) / (b - a)))];
  const corners = [ACROSS.header, ACROSS.back].flatMap((edge) => [[cut(piece(edge, 0, a), 1)], [cut(piece(edge, b, 1), 1)]]);
  const beside = [channel, mirrored(channel)].map((edge) => rim(channelled(false), edge));
  s.panel([net({ from: line, to: mirrored(line), start, end })], [...beside, rim(glued, inner(ACROSS.header)), rim(hinged, inner(ACROSS.back)), ...corners.map((edge) => rim(dropped, edge))]);
  return [s.mesh(m)];
}

/** Under the skin a rim, and ribs that cross. */
const ribs = (u: number, v: number): number => FOLD + 0.02 * Math.min(1, Math.min(u, 1 - u, v, 1 - v) / 0.06) * (0.55 + 0.45 * Math.cos(6 * Math.PI * v) * Math.cos(4 * Math.PI * u));

export function bonnet(m: THREE.Material): THREE.Mesh[] {
  const s = new Sheet(), line = [cut(L.bonnet, [0.04, 0.12, 0.23, 0.35, 0.48, 0.61, 0.73, 0.84, 0.93, 1])], lash = [cut(L.lash, 5)];
  const start = [cut(ACROSS.cowl, 18)], end = [...lash, cut(ACROSS.lip, 8), ...back(mirrored(lash))];
  const [skin] = s.panel([net({ from: line, to: mirrored(line), start, end })], [rim(shallow, [...line, ...end, ...back(mirrored(line)), ...back(start)])], [null]);
  s.net(sunk(skin, ribs), 0.75, true);
  return [s.mesh(m)];
}
