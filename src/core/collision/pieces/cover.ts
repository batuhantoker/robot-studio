/** Convex pieces that cover surfaces closely: hulls bridge hollows, so a body is cut where that leaves out the most air. */
import { type Cells, cellsOf } from './cells';
import { type Piece, cut } from './cuts';
import { extremes } from './quickhull';
import type { Surface } from './surface';

/** Cuts for one robot, and how thick (m) a layer of air one has to save. */
const CUTS = 40, DEPTH = 0.002;
/** How far (m) a surface may stand out of its piece. */
const OUT = 0.0005;

/** A polygon's part below `at` along `axis`, and the part above. */
function split(polygon: number[], axis: number, at: number): [number[], number[]] {
  const below: number[] = [], above: number[] = [];
  for (let i = 0, j = polygon.length - 3; i < polygon.length; j = i, i += 3) {
    const from = polygon[j + axis] - at, to = polygon[i + axis] - at;
    if (from < 0 !== to < 0) for (let k = 0, t = from / (from - to); k < 3; k++) {
      const v = polygon[j + k] + (polygon[i + k] - polygon[j + k]) * t;
      below.push(v);
      above.push(v);
    }
    (to < 0 ? below : above).push(polygon[i], polygon[i + 1], polygon[i + 2]);
  }
  return [below, above];
}

/** The points of each piece: its share of the surface's, and those where triangles cross a cut. */
function shares({ points: p, faces: f }: Surface, { grid, ijk, of }: Cells, whole: Piece): Float32Array[] {
  if (!whole.halves) return [p];
  const crossings: number[][] = [], number = new Map<Piece, number>(), home = new Uint8Array(ijk.length / 3);
  const visit = (piece: Piece): void => {
    if (piece.halves) return piece.halves.forEach(visit);
    for (let c = 0; c < piece.cells.length; c++) home[piece.cells[c]] = crossings.length;
    number.set(piece, crossings.length);
    crossings.push([]);
  };
  visit(whole);
  const deal = (piece: Piece, polygon: number[]): void => {
    if (!polygon.length) return;
    if (!piece.halves) return void crossings[number.get(piece)!].push(...polygon);
    split(polygon, piece.axis, grid[piece.axis] + piece.at * grid[3]).forEach((side, i) => deal(piece.halves![i], side));
  };
  for (let t = 0; t < f.length; t += 3) {
    const at = home[of[f[t]]], a = 3 * f[t], b = 3 * f[t + 1], c = 3 * f[t + 2];
    if (at !== home[of[f[t + 1]]] || at !== home[of[f[t + 2]]]) deal(whole, [p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]]);
  }
  const ends = crossings.map((l) => l.length);
  for (let i = 0; i < of.length; i++) ends[home[of[i]]] += 3;
  const out = ends.map((n, i) => {
    const all = new Float32Array(n);
    all.set(crossings[i]);
    return all;
  });
  for (let i = 0; i < of.length; i++) {
    const to = home[of[i]], at = (ends[to] -= 3);
    out[to][at] = p[3 * i];
    out[to][at + 1] = p[3 * i + 1];
    out[to][at + 2] = p[3 * i + 2];
  }
  return out;
}

/** The corners of the pieces round each of one robot's surfaces; one with nothing to draw has none. */
export function cover(surfaces: Surface[]): Float32Array[][] {
  const drawn = surfaces.filter((s) => s.points.some(Number.isFinite)), cells = drawn.map(cellsOf), whole = cut(cells, drawn.length + CUTS, DEPTH);
  const pieces = new Map(drawn.map((s, i) => [s, shares(s, cells[i], whole[i]).map((p) => extremes(p, OUT))]));
  return surfaces.map((s) => pieces.get(s) ?? []);
}
