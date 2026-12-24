/** Where to cut bodies so that hulls round the pieces hold clearly less air than hulls round the whole. */
import { ACROSS, type Cells } from './cells';

/** A body or a part of one: whole, or cut in two before column (row, layer) `at`. */
export interface Piece {
  cells: ArrayLike<number>;
  volume: number;
  axis: number;
  at: number;
  /** Volume its best cut takes out of the hulls. */
  saved: number;
  halves?: [Piece, Piece];
}

/** Half of the 26 ways out of a cube, through its sides, edges and corners; the other half are their opposites. */
const WAYS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]];
const HALF = WAYS.length, ALL = [...WAYS, ...WAYS.map((w) => w.map((v) => -v))], WIDE = ALL.length;

/** The triangles between neighbouring ways, eight round each side of the cube, wound outwards. */
const FACETS = Uint8Array.from([0, 1, 2].flatMap((k) => [1, -1].flatMap((s) => {
  const at = (u: number, v: number) => ALL.findIndex((w) => w[k] === s && w[(k + 1) % 3] === u && w[(k + 2) % 3] === v);
  const ring = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([u, v]) => at(u, v));
  return ring.flatMap((a, i) => (s > 0 ? [at(0, 0), a, ring[(i + 1) % 8]] : [at(0, 0), ring[(i + 1) % 8], a]));
})));

/** Per slab of cells and way out, how far the furthest point is and which one that is: gathered from below, then from above. */
const far = new Float32Array(2 * ACROSS * WIDE), who = new Uint16Array(2 * ACROSS * WIDE);

/** Volume round the furthest points in one row of the table. */
function volume(p: Float32Array, row: number): number {
  let sum = 0;
  for (let f = 0; f < FACETS.length; f += 3) {
    const a = 3 * who[row + FACETS[f]], b = 3 * who[row + FACETS[f + 1]], c = 3 * who[row + FACETS[f + 2]];
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return sum / 6;
}

/** Fill the table for the slabs across `axis`; returns the first slab and their number. */
function gather(ijk: Uint8Array, ways: Float32Array, cells: ArrayLike<number>, axis: number): [number, number] {
  let first = ACROSS, last = 0;
  for (let c = 0; c < cells.length; c++) {
    const s = ijk[3 * cells[c] + axis];
    if (s < first) first = s;
    if (s > last) last = s;
  }
  const n = last - first + 1, end = n * WIDE;
  far.fill(-Infinity, 0, end);
  for (let c = 0; c < cells.length; c++) {
    const cell = cells[c], row = (ijk[3 * cell + axis] - first) * WIDE;
    for (let w = 0, at = row; w < HALF; w++, at++) {
      const d = ways[cell * HALF + w];
      if (d > far[at]) {
        far[at] = d;
        who[at] = cell;
      }
      if (-d > far[at + HALF]) {
        far[at + HALF] = -d;
        who[at + HALF] = cell;
      }
    }
  }
  far.copyWithin(end, 0, end);
  who.copyWithin(end, 0, end);
  for (let at = WIDE; at < end; at++) if (far[at - WIDE] > far[at]) {
    far[at] = far[at - WIDE];
    who[at] = who[at - WIDE];
  }
  for (let at = 2 * end - WIDE - 1; at >= end; at--) if (far[at + WIDE] > far[at]) {
    far[at] = far[at + WIDE];
    who[at] = who[at + WIDE];
  }
  return [first, n];
}

/** How far each point is along each way. */
function waysOf(p: Float32Array): Float32Array {
  const out = new Float32Array((p.length / 3) * HALF);
  for (let i = 0, o = 0; i < p.length; i += 3) for (const [x, y, z] of WAYS) out[o++] = x * p[i] + y * p[i + 1] + z * p[i + 2];
  return out;
}

/** Its best cut, among all between two slabs of cells. No point stands right at a cut, so any would seem to save a layer: a slab next to it counts for both halves. */
function weigh({ ijk, points }: Cells, ways: Float32Array, cells: ArrayLike<number>): Piece {
  const best: Piece = { cells, volume: 0, axis: -1, at: 0, saved: 0 };
  for (let axis = 0; axis < 3; axis++) {
    const [first, n] = gather(ijk, ways, cells, axis), above = n * WIDE;
    if (!axis) best.volume = volume(points, above);
    for (let s = 1, last = volume(points, 0) + best.volume; s < n; s++) {
      const both = volume(points, s * WIDE) + volume(points, above + s * WIDE), saved = best.volume - Math.min(last, both);
      if (saved > best.saved) Object.assign(best, { axis, at: first + s, saved });
      last = both;
    }
  }
  return best;
}

/** Cut bodies in at most `most` pieces together, the best cut first, while one saves a layer `depth` (m) thick over a side of a cube as big as its piece. */
export function cut(bodies: Cells[], most: number, depth: number): Piece[] {
  const best = bodies.map((body) => {
    const ways = waysOf(body.points);
    return (cells: ArrayLike<number>) => weigh(body, ways, cells);
  });
  const whole = bodies.map(({ ijk }, i) => best[i](Array.from({ length: ijk.length / 3 }, (_, c) => c)));
  const open = whole.map((piece, body) => ({ piece, body }));
  while (open.length < most) {
    const [next] = open.filter(({ piece: { saved, volume } }) => saved > depth * Math.cbrt(volume) ** 2).sort((a, b) => b.piece.saved - a.piece.saved);
    if (!next) break;
    const { piece, body } = next, { ijk } = bodies[body], sides: [number[], number[]] = [[], []];
    for (let c = 0; c < piece.cells.length; c++) sides[+(ijk[3 * piece.cells[c] + piece.axis] >= piece.at)].push(piece.cells[c]);
    piece.halves = [best[body](sides[0]), best[body](sides[1])];
    open.splice(open.indexOf(next), 1, ...piece.halves.map((half) => ({ piece: half, body })));
  }
  return whole;
}
