/** The part in a holder: a sheet that shows on its front, corner by corner, what has been done to it. */
import * as THREE from 'three';
import { type Vec3, cross, normalize, scale, sub } from '../../../../core/math/linear/vec';
import { type Does, ORDER } from '../../../../core/site/surface/finishes';
import type { Patch } from '../../../../core/site/surface/patch';
import type { Work } from '../../../../core/site/surface/work';
import { skin } from '../cnc/fused';

/** A colour, how rough it is, and how much of a metal. */
type Look = readonly number[];
const look = (color: string, rough: number, metal: number): Look => [...new THREE.Color(color).toArray(), rough, metal];
/** As it comes, and once something has been done to it. */
const BARE = look('#7d868e', 0.5, 0.45), WORKED: Readonly<Record<Does, Look>> = { sand: look('#d5d8da', 0.82, 0.12), paint: look('#1f63c6', 0.24, 0), scan: look('#35b894', 0.5, 0) };
/** The more a spot gets the more of that is seen, nearly all once it has enough. */
const SHOWS = 4;
/** Its back needs no more pieces than that along and across. */
const BACK = [24, 14];

interface Corner {
  p: Vec3;
  n: Vec3;
  /** The dot it looks like; none for the back. */
  dot: number;
}

export interface Sheet {
  mesh: THREE.Mesh;
  /** Paint it as it is now. */
  show(m: Pick<Work, 'changes' | 'coats'>): void;
}

export function sheetOf(patch: Patch, thick: number): Sheet {
  const { along, across, dots, outs } = patch, corners: Corner[] = [], index: number[] = [], cols = along + 2, rows = across + 2;
  const inside = (i: number, n: number) => Math.min(Math.max(i - 1, 0), n - 1), part = (i: number, n: number) => (i === 0 ? 0 : i > n ? 1 : (i - 0.5) / n), three = (all: Float64Array, k: number): Vec3 => [all[3 * k], all[3 * k + 1], all[3 * k + 2]];
  const front = (i: number, j: number): Corner => {
    const dot = inside(i, along) + along * inside(j, across), isEdge = i % (cols - 1) === 0 || j % (rows - 1) === 0;
    return { ...(isEdge ? patch.at(part(i, along), part(j, across)) : { p: three(dots, dot), n: three(outs, dot) }), dot };
  };
  /** Rows of corners with triangles between them, `back` as they are seen from behind. */
  const grid = (n: number, m: number, at: (i: number, j: number) => Corner, isBack = false) => {
    const from = corners.length;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      corners.push(at(i, j));
      const a = from + i + j * n, b = a + n;
      if (i < n - 1 && j < m - 1) index.push(...(isBack ? [a, b + 1, a + 1, a, b, b + 1] : [a, a + 1, b + 1, a, b + 1, b]));
    }
  };
  const under = ({ p, n, dot }: Corner): Corner => ({ p: sub(p, scale(n, thick)), n, dot });
  grid(cols, rows, front);
  // Its edge, once round.
  const span = (n: number) => Array.from({ length: n - 1 }, (_, i) => i), right = cols - 1, top = rows - 1;
  const round = [...span(cols).map((i) => [i, 0]), ...span(rows).map((j) => [right, j]), ...span(cols).map((i) => [right - i, top]), ...span(rows).map((j) => [0, top - j])].map(([i, j]) => front(i, j));
  const rim = round.map((c, i): Corner => ({ ...c, n: normalize(cross(sub(round[(i + 1) % round.length].p, round.at(i - 1)!.p), c.n)) }));
  grid(round.length + 1, 2, (i, j) => { const k = i % round.length; return j ? rim[k] : { ...rim[k], p: under(round[k]).p }; });
  grid(BACK[0] + 1, BACK[1] + 1, (i, j) => { const { p, n } = patch.at(i / BACK[0], j / BACK[1]); return { p: sub(p, scale(n, thick)), n: scale(n, -1), dot: -1 }; }, true);
  const { mesh, place, tint, changed } = skin(corners.length, index, corners.flatMap(({ n }) => n), true), tone = [...BARE];
  corners.forEach(({ p }, i) => { place.setXYZ(i, ...p); tint(i, BARE); });
  let as = NaN;
  return {
    mesh,
    show({ changes, coats }) {
      if (changes === as) return;
      as = changes;
      const done = ORDER.flatMap((does) => (coats[does] ? [{ got: coats[does], to: WORKED[does] }] : []));
      corners.forEach(({ dot }, i) => {
        if (dot < 0) return;
        BARE.forEach((v, k) => (tone[k] = v));
        for (const { got, to } of done) if (got[dot]) {
          const share = 1 - Math.exp(-SHOWS * got[dot]);
          to.forEach((v, k) => (tone[k] += share * (v - tone[k])));
        }
        tint(i, tone);
      });
      changed(false);
    },
  };
}
