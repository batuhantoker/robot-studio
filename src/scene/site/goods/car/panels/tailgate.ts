/** The tailgate: a skin below, and a frame round its window with a lip that runs on from the roof. */
import type * as THREE from 'three';
import { type Vec3, add } from '../../../../../core/math/linear/vec';
import { outOf } from '../../../../../core/site/car/body/cast';
import { piece } from '../../../../../core/site/car/body/path';
import { ACROSS, WINDOWS } from '../../../../../core/site/car/lines/across';
import { CORNERS, LINES } from '../../../../../core/site/car/lines/side';
import { even, folds } from '../sheet/forms';
import { DEEP, deeply, glued } from '../sheet/hems';
import { back, cut, mirrored, net, over, straight, sunk } from '../sheet/net';
import { rim } from '../sheet/rim';
import { Sheet } from '../sheet/sheet';
import { tray } from '../sheet/tray';
import { WIDE } from './top';

const L = LINES, W = WINDOWS.back;

/** Along half of its lower edge to the middle: close together round the corner. */
export const SOLE = [0.04, 0.08, 0.12, 0.17, 0.3, 0.6, 1];

export function tailgate(m: THREE.Material): THREE.Mesh[] {
  const s = new Sheet(), hatch = cut(L.hatch, 7), side = cut(W.side, 7), corner = [cut(straight(CORNERS.hip, W.side(0)), 3)];
  const belt = [cut(ACROSS.belt, 14)], under = [cut(W.under, 14)], low = [cut(L.hip, [0.3, 0.6, 1]), cut(L.inner, 5)];
  const sole = [cut(piece(ACROSS.sole, 0, 0.5), SOLE), ...back([cut(piece(ACROSS.sole, 1, 0.5), SOLE)])];
  const outer = [...back([hatch]), cut(ACROSS.back, WIDE), ...mirrored([hatch])], window = [side, cut(W.over, WIDE), ...back(mirrored([side]))];
  const [skin] = s.panel([
    net({ from: low, to: mirrored(low), start: belt, end: sole }),
    net({ from: belt, to: under, start: corner, end: mirrored(corner) }),
    net({ from: outer, to: window, start: corner, end: mirrored(corner) }),
  ], [rim(deeply, [...outer, ...mirrored(low), ...back(sole), ...back(low)]), rim(glued, [...window, ...back(under)])], [null, DEEP, DEEP]);
  const { p } = skin, edges = [p.at(-1)!, p.map((row) => row[0]), p.map((row) => row.at(-1)!)];
  s.net(sunk(skin, (_u, _v, q) => tray(edges, q)), 0.8, true);
  return [lip(s).mesh(m)];
}

/** Over the window: how far it stands out behind, and how thick it is there (m). */
const LIP = { far: 0.09, thick: 0.02 };
function lip(s: Sheet): Sheet {
  const half = even(8).map((u) => 0.035 + 0.465 * u), line = over([cut((t) => ACROSS.back(half[0] + (half.at(-1)! - half[0]) * t), 8)]);
  const root = [line[0].line(0), ...line.flatMap(({ line: l, at }) => at.map(l))];
  const rows = [[0.008, 0], [0.04, 0.009], [LIP.far, 0.026], [LIP.far - 0.004, 0.026 + LIP.thick], [0.03, 0.05]].map(([far, down]) => root.map((p, i): Vec3 => {
    const v = Math.abs(2 * (i / (root.length - 1)) - 1), n = outOf(p);
    return add(p, [-far * (1 - 0.3 * v ** 4) - 0.001 * n[0], 0, 0.0006 - down]);
  }));
  folds(s, rows.slice(0, 4), [-3, 0, 4], [1, 1, 0.85]);
  folds(s, rows.slice(3), [-3, 0, -4], 0.5);
  for (const k of [0, root.length - 1]) {
    const y = Math.sign(root[k][1]), c = rows.map((r) => s.corner(r[k], [0, y, 0], 0.8));
    for (let i = 2; i < c.length; i++) s.tri(c[0], c[i - 1], c[i]);
  }
  return s;
}
