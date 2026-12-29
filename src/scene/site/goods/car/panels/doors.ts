/** The two left doors: a skin with its edge folded round a hollow inner sheet, and a frame round the window. */
import type * as THREE from 'three';
import { piece } from '../../../../../core/site/car/body/path';
import { WINDOWS } from '../../../../../core/site/car/lines/across';
import { CORNERS, LINES } from '../../../../../core/site/car/lines/side';
import { DEEP, deeply, sealed } from '../sheet/hems';
import { type Cuts, back, cut, net, straight, sunk } from '../sheet/net';
import { rim } from '../sheet/rim';
import { Sheet } from '../sheet/sheet';
import { tray } from '../sheet/tray';
import { BEHIND, UP } from './side';

const L = LINES, C = CORNERS, F = WINDOWS.front, R = WINDOWS.rear, post = cut(L.post, 6), doors = cut(L.doors, UP);

/** Less deep round the loudspeaker and the window's motor. */
const hill = (u: number, v: number): number => 0.02 * Math.min(1, 4 * Math.max(0, 1 - ((u - 0.42) / 0.3) ** 2 - ((v - 0.48) / 0.34) ** 2));

/** Up along `front` and `rear` to a window; `over` is the door's edge above from one to the other, and `frame` the window's there. */
function door(m: THREE.Material, { edge, sill, over, under, frame, ends }: { edge: Cuts; sill: Cuts; over: Cuts; under: Cuts; frame: Cuts; ends: readonly [Cuts, Cuts] }): THREE.Mesh[] {
  const s = new Sheet(), below = net({ from: edge, to: [doors], start: sill, end: [...ends[0], ...under, ...back(ends[1])] }), [first, last] = ends;
  const ring = net({ from: over, to: frame, start: first, end: last });
  const [skin] = s.panel([below, ring], [rim(deeply, [...sill, doors, ...back(over), ...back(edge)]), rim(sealed, [...frame, ...back(under)])], [null, DEEP]);
  const { p } = skin, edges = [p[0], p.map((row) => row[0]), p.map((row) => row.at(-1)!)];
  s.net(sunk(skin, (u, v, q) => tray(edges, q) - hill(u, v)), 0.8, true);
  return [s.mesh(m)];
}

export const doorFront = (m: THREE.Material): THREE.Mesh[] => door(m, {
  edge: [cut(L.front, UP)], sill: [cut(L.sillFront, 14)], over: [cut(L.pillar, 8), cut(L.overFront, 5), ...back([post])],
  under: back([cut(F.under, 8)]), frame: [cut(piece(F.over, 0, 0.62), 8), cut(piece(F.over, 0.62, 1), 5), cut(F.post, 6)],
  ends: [[cut(straight(C.pillar, F.under(1)), 3)], [cut(straight(C.belt, F.under(0)), 3)]],
});

export const doorRear = (m: THREE.Material): THREE.Mesh[] => door(m, {
  edge: [cut(L.rear, BEHIND)], sill: back([cut(L.sillRear, 14)]), over: [...back([cut(L.behind, 12)]), ...back([cut(L.overRear, 8)]), ...back([post])],
  under: [cut(R.under, 8)], frame: [...back([cut(R.behind, 12)]), ...back([cut(R.over, 8)]), ...back([cut(R.post, 6)])],
  ends: [[cut(straight(C.quarter, R.under(0)), 3)], [cut(straight(C.belt, R.under(1)), 3)]],
});
