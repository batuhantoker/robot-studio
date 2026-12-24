/** Damped Gauss–Newton for a handful of unknowns, each held within its range. */

function solveSmall(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-14) return null;
    for (let r = c + 1; r < n; r++) {
      const k = M[r][c] / M[c][c];
      for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let j = r + 1; j < n; j++) s -= M[r][j] * x[j];
    x[r] = s / M[r][r];
  }
  return x;
}

/** The unknowns near `ref` with the least sum of squares over `residual`. */
export function leastSquares(residual: (x: number[]) => number[], ref: number[], ranges: number[][], iterations: number): number[] {
  let x = ref.map((v, k) => Math.min(Math.max(v, ranges[k][0]), ranges[k][1]));
  let res = residual(x);
  let cost = res.reduce((s, v) => s + v * v, 0);
  let lambda = 1e-4;
  for (let it = 0; it < iterations; it++) {
    const J = x.map((_, k) => {
      const xs = [...x];
      xs[k] += 1e-4;
      return residual(xs).map((v, i) => (v - res[i]) / 1e-4);
    });
    const A = J.map((a) => J.map((b) => a.reduce((s, v, i) => s + v * b[i], 0)));
    const grad = J.map((a) => a.reduce((s, v, i) => s + v * res[i], 0));
    let improved = false;
    for (let t = 0; t < 4 && !improved; t++) {
      const M = A.map((row, i) => row.map((v, j) => v + (i === j ? lambda * (1 + A[i][i]) : 0)));
      const step = solveSmall(M, grad.map((v) => -v));
      if (!step) break;
      const next = x.map((v, k) => Math.min(Math.max(v + step[k], ranges[k][0]), ranges[k][1]));
      const nres = residual(next);
      const ncost = nres.reduce((s, v) => s + v * v, 0);
      if (ncost < cost) {
        const moved = Math.max(...next.map((v, k) => Math.abs(v - x[k])));
        [x, res, cost] = [next, nres, ncost];
        lambda = Math.max(1e-7, lambda / 3);
        improved = true;
        if (moved < 1e-5) it = iterations;
      } else lambda *= 10;
    }
    if (!improved) break;
  }
  return x;
}
