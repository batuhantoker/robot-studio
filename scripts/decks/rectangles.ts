/** Free rectangles on a grid of cells: the roomiest one, and the largest around another. */

/** Rows of cells ahead, columns to the left; a cell is at row times `ny` plus column. */
export interface Grid {
  nx: number;
  ny: number;
}

/** Cell ranges, the ends left out: rows ahead, then columns to the left. */
export type Cells = [i0: number, i1: number, j0: number, j1: number];

const areaOf = ([i0, i1, j0, j1]: Cells) => (i1 - i0) * (j1 - j0);

/** Area times the short side: a square place takes a bigger foot than a long strip of the same area. */
export const roominess = (c: Cells) => areaOf(c) * Math.min(c[1] - c[0], c[3] - c[2]);

/** The roomiest rectangle at least `least` cells long and wide: the largest-rectangle-in-a-histogram walk, row by row. */
export function roomiest({ nx, ny }: Grid, free: Uint8Array, least: number): Cells | null {
  const run = new Int32Array(ny + 1);
  let best: Cells | null = null;
  for (let i = 0; i < nx; i++) {
    const open: number[] = [];
    for (let j = 0; j <= ny; j++) {
      run[j] = j < ny && free[i * ny + j] ? run[j] + 1 : 0;
      while (open.length && run[open.at(-1)!] >= run[j]) {
        const length = run[open.pop()!], found: Cells = [i - length + 1, i + 1, open.length ? open.at(-1)! + 1 : 0, j];
        if (Math.min(length, j - found[2]) >= least && (!best || roominess(found) > roominess(best))) best = found;
      }
      open.push(j);
    }
  }
  return best;
}

type Range = [lo: number, hi: number];

const shared = (a: Range, b: Range): Range => [Math.max(a[0], b[0]), Math.min(a[1], b[1])];

/** The free columns around `j0` to `j1` in row `i`; null where those aren't free themselves. */
function columns({ ny }: Grid, free: Uint8Array, i: number, j0: number, j1: number): Range | null {
  let lo = j1, hi = j0;
  while (lo > 0 && free[i * ny + lo - 1]) lo--;
  while (hi < ny && free[i * ny + hi]) hi++;
  return lo <= j0 && hi >= j1 ? [lo, hi] : null;
}

/** The rectangle of the largest area around a free one, so nowhere narrower than that. */
export function around(grid: Grid, free: Uint8Array, [i0, i1, j0, j1]: Cells): Cells {
  const rows = Array.from({ length: grid.nx }, (_, i) => columns(grid, free, i, j0, j1));
  let best: Cells = [i0, i1, j0, j1], back = rows.slice(i0, i1).reduce<Range>((all, r) => shared(all, r!), [0, grid.ny]);
  for (let a = i0; a >= 0 && rows[a]; a--) {
    back = shared(back, rows[a]!);
    let ahead = back;
    for (let b = i1; ; b++) {
      if (areaOf([a, b, ...ahead]) > areaOf(best)) best = [a, b, ...ahead];
      if (b === grid.nx || !rows[b]) break;
      ahead = shared(ahead, rows[b]!);
    }
  }
  return best;
}
