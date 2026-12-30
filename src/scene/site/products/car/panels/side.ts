/** The left side in one piece: front wing, sill, pillars and rear wing round the opening for the doors, with the post between them set back. */
import type * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { ease } from '../../../../../core/site/products/car/body/curve';
import { flank, off, piece } from '../../../../../core/site/products/car/body/path';
import { WHEEL } from '../../../../../core/site/products/car/body/surface';
import { FLANGE, GAP, ROUND, SHEET } from '../../../../../core/site/products/car/joints/flanges';
import { SILLS } from '../../../../../core/site/products/car/joints/seams';
import { CORNERS, DOOR, FOOT, LINES, SILL, arch } from '../../../../../core/site/products/car/lines/side';
import { even, folds } from '../sheet/forms';
import { POCKET, channelled, folded, glued, ledged, lipped, pocketed, stepped } from '../sheet/hems';
import { arc, back, cut, halved, net, straight, sunk } from '../sheet/net';
import { rim } from '../sheet/rim';
import { Sheet } from '../sheet/sheet';
import { lampRear } from './lamps';
import { roofCuts } from './top';

const L = LINES, C = CORNERS, { front: F, rear: B } = WHEEL;
/** Up along a door, close together where the shoulder runs; and out from a wheel arch, where it stands out. */
export const UP = [0.1, 0.26, 0.42, 0.57, 0.7, 0.77, 0.82, 0.86, 0.91, 0.96, 1];
/** The same behind the rear door, where the line bends round the arch, and in over the shoulder. */
export const BEHIND = [0.1, 0.21, 0.33, 0.46, 0.6, 0.73, 0.81, 0.87, 0.915, 0.96, 1];
/** Along under the sill, from one wheel house to the other: close together where the arches stand out. */
export const UNDER = [-0.049, -0.035, -0.02, 0, 0.03, 0.09, 0.2, 0.32, 0.44, 0.56, 0.68, 0.79, 0.88, 0.94, 0.98, 1.005, 1.022, 1.037];
const OUT = [0.05, 0.12, 0.23, 0.38, 0.54, 0.69, 0.82, 0.92, 1], RAIL = [0.12, 0.3, 0.5, 0.7, 0.88, 1];
/** So many steps up the rear door a strip of its own begins, which goes along the shoulder to the lamp's tip. */
const STEPS = 6, SHOULDER = BEHIND[STEPS - 1];
/** On the bonnet's edge over the tip of the front lamp; and under the rear window over the tip of the rear one, where the rail is cut too. */
const LAMP = 0.72, HIPS = RAIL[3], belt = straight(C.quarter, C.hip);

const cuts = {
  footFront: cut(L.footFront, 2), front: cut(L.front, UP), footRear: cut(L.footRear, 2), rear: cut(L.rear, BEHIND), sills: [cut(L.sillFront, 8), cut(L.sillRear, 7)],
  pillar: cut(straight(C.pillar, C.screen), RAIL), gutter: cut(L.gutter, 3), wing: cut(piece(L.bonnet, 0, LAMP), 9), horn: cut(piece(L.bonnet, LAMP, 1), 6),
  tip: cut(straight(L.bonnet(LAMP), C.tip), 5), cheek: cut(L.cheek, 5), brow: cut(L.brow, 6), nose: cut(straight(arch(F, 25), C.cheek), OUT),
  over: [cut(L.pillar, 8), cut(L.overFront, 5), cut(L.overRear, 7), cut(L.behind, 12)],
  screen: cut(L.screen, 8), roof: roofCuts, hatch: cut(L.hatch, 8), hip: cut(L.hip, 5),
  low: cut(piece(L.rear, 0, SHOULDER), BEHIND.slice(0, STEPS).map((t) => t / SHOULDER)), high: cut(piece(L.rear, SHOULDER, 1), BEHIND.slice(STEPS).map((t) => (t - SHOULDER) / (1 - SHOULDER))),
  hips: halved(cut(piece(belt, 0, HIPS), RAIL.slice(0, 4).map((t) => t / HIPS))),
  point: cut(straight(belt(HIPS), C.point), 5), crown: cut(L.crown, 7), jaw: cut(L.jaw, 5), tail: cut(straight(arch(B, 155), C.heel), [0.07, 0.18, 0.35, 0.55, 0.75, 0.9, 1]),
  archFront: [arc(F, 180 + FOOT, 192.4, 2), arc(F, 192.4, 118, 11), arc(F, 118, 108, 9), arc(F, 108, 57, 9), arc(F, 57, 50, 5), arc(F, 50, 25, 5)],
  archRear: [arc(B, -FOOT, -8, 2), arc(B, -8, 45, STEPS), arc(B, 45, 115, 8), arc(B, 115, 155, 5)],
};
const c = cuts, shelf = cut(straight(L.rear(SHOULDER), C.point), c.hips.at);

export function side(m: THREE.Material): THREE.Mesh[] {
  const s = new Sheet();
  s.panel([
    // The front wing round its arch, and the horn over the lamp.
    net({ from: c.archFront, to: [c.footFront, c.front, c.pillar, c.gutter, c.wing, c.tip, ...back([c.cheek])], end: [c.nose] }),
    net({ from: [c.horn], to: [c.brow], start: [c.tip] }),
    // The rear wing the same way, up to the shoulder; and along that.
    net({ from: c.archRear, to: [c.footRear, c.low, shelf, c.jaw], end: [c.tail] }),
    net({ from: [shelf], to: [c.hips], start: [c.high], end: back([c.point]) }),
    net({ from: [cut(piece(belt, HIPS, 1), [(RAIL[4] - HIPS) / (1 - HIPS), 1]), c.hip], to: back([c.crown]), start: [c.point] }),
    net({ from: [cut((t) => flank(0.8 - 1.722 * t, SILL), 15)], to: c.sills, start: [c.footFront], end: [c.footRear] }),
    // From the front pillar along the roof to the rear one.
    net({ from: c.over, to: [c.screen, ...c.roof, c.hatch], start: [c.pillar], end: [cut(belt, RAIL)] }),
  ], [
    rim(stepped, [...c.sills, c.rear, ...back(c.over), ...back([c.front])]),
    rim(lipped, c.archFront), rim(folded, [c.nose, c.cheek, c.brow]), rim(ledged, back([c.gutter, c.wing, c.horn])), rim(glued, [c.screen]), rim(channelled(true), c.roof),
    rim(stepped, [c.hatch, c.hip]), rim(pocketed, [c.crown, c.jaw]), rim(folded, back([c.tail])), rim(lipped, c.archRear),
  ]);
  // Under the sill from arch to arch: in, and down to where the floor is welded on.
  const inner = (z: number) => UNDER.map(SILLS).map(([x, y]): Vec3 => [x, y, z]);
  folds(s, [inner(SILL).map(([x, y, z]): Vec3 => [x, y + FLANGE.sill.in, z]), inner(FLANGE.sill.high), inner(0)], [0, 9, -3], [0.5, 0.7], true);
  // The pocket the rear lamp sits in, with its two walls that are not a wing's edge; that beside the tailgate goes on behind it.
  const hole = lampRear(3), last = hole.p[0].length - 1, floor = sunk(hole, POCKET), rows = [sunk(hole, 0.014), floor].map(({ p }) => [p[0], p.map((r) => r[last])]);
  s.net(floor, 0.5).net(floor, 0.5, true);
  for (const k of [0, 1]) folds(s, [rows[0][k], rows[1][k], ...(k ? [] : [even(3).map(off(L.inner, 0.022, 0.034))])], [-1.9, 0.75, 0.62], 0.5, true);
  // A gusset under the corner of roof and tailgate, where their flanges end.
  folds(s, [1.15, 1.199].map((z): Vec3[] => [[-1.443, 0.466, z], [-1.417, 0.52, z]]), [0, 0, 1.17], 0.5, true);
  // At the lamp's tip the two edges of the wing leave a slit.
  folds(s, [0.002, 0.062].map((deep) => even(1).map(off((t) => flank(-1.682, 0.67 + 0.036 * t), 0, deep))), [-1.9, 0.75, 0.62], 0.5, true);
  // The wing's edges are drawn from outside only; from the seats one would look through them.
  const behind = [[-GAP - ROUND - SHEET, SHEET], [-GAP - SHEET, 0.006], [-GAP - SHEET, POCKET], [0.004, POCKET]] as const;
  for (const line of [L.crown, L.jaw]) folds(s, behind.map(([left, deep]) => even(6).map(off(line, left, deep))), [-1.9, 0.75, 0.62], 0.5, 'behind');
  return [post(s).mesh(m)];
}

/** Between the doors: a hollow post behind them, wide at its foot. */
function post(s: Sheet): Sheet {
  const wide = (t: number) => 0.055 + 0.05 * Math.max(0, 1 - t / 0.25) ** 2 + 0.02 * Math.max(0, (t - 0.85) / 0.15) ** 2;
  const line = (way: number) => (t: number): Vec3 => { const z = DOOR - 0.01 + 1.09 * t; return flank(-0.128 - 0.075 * t ** 1.6 + way * wide(t), Math.min(z, 1.143)); };
  const whole = net({ from: [cut(line(1), 14)], to: [cut(line(-1), 14)] }, 2), front = sunk(whole, FLANGE.door.deep), rear = sunk(whole, (t) => 0.105 - 0.026 * ease(0.75, 1, t));
  s.net(front, 0.8).net(rear, 0.6, true);
  for (const [j, x] of [[0, 1], [2, -1]]) s.strip(front.p.map((r) => s.corner(r[j], [x, 0, 0], 0.7)), rear.p.map((r) => s.corner(r[j], [x, 0, 0], 0.5)));
  return s;
}
