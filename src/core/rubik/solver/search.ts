/**
 * Kociemba's two-phase algorithm, the solver OpenAI's Dactyl took its face turns from. Phase 1 brings the cube
 * into <U, D, R2, L2, F2, B2> (corners and edges oriented, the middle-slice edges in the slice); phase 2 solves it
 * with those moves only. Both phases are IDA* searches over coordinates with BFS-filled pruning tables.
 */
import { type CubieCube, type Move, applyMove } from '../cube';
import { N_SLICE, cornerPermOf, edgePermOf, flipOf, sliceOf, slicePermOf, twistOf } from './coordinates';
import { P2, tables } from './tables';

const IN_P2 = new Set(P2);

export interface SolveOptions {
  /** Stop at the first solution this short or shorter. */
  target?: number;
  /** After this long, settle for the best solution found so far. */
  budgetMs?: number;
}

const toMove = (m: number): Move => ({ face: Math.floor(m / 3), turns: ((m % 3) + 1) as Move['turns'] });

/** Face turns that solve `cube`; Kociemba's first solutions are usually 20 to 23 moves, refined towards `target`. */
export function solve(cube: CubieCube, opts: SolveOptions = {}): Move[] {
  const T = tables();
  const target = opts.target ?? 20;
  const deadline = Date.now() + (opts.budgetMs ?? 400);
  const path1 = new Int8Array(32);
  const path2 = new Int8Array(32);
  let best: number[] | null = null;
  let bestLen = 31;
  const done = () => !!best && (bestLen <= target || Date.now() > deadline);

  const search2 = (c: number, e: number, s: number, n: number, togo: number, last: number): boolean => {
    if (togo === 0) return c === 0 && e === 0 && s === 0;
    for (let k = 0; k < P2.length; k++) {
      const f = Math.floor(P2[k] / 3);
      if (f === last || f === last - 3) continue;
      const c2 = T.corner2[c * 10 + k], e2 = T.edge2[e * 10 + k], s2 = T.slicePerm2[s * 10 + k];
      if (Math.max(T.cornerSlice[c2 * 24 + s2], T.edgeSlice[e2 * 24 + s2]) >= togo) continue;
      path2[n] = P2[k];
      if (search2(c2, e2, s2, n + 1, togo - 1, f)) return true;
    }
    return false;
  };

  const phase2 = (n1: number) => {
    let c = cube;
    for (let i = 0; i < n1; i++) c = applyMove(c, toMove(path1[i]));
    const cp = cornerPermOf(c), ep = edgePermOf(c), sp = slicePermOf(c);
    // Phase 2 rarely needs more than 11 moves; a deeper phase 1 finds those cubes sooner than a deep phase 2 does.
    const most = Math.min(bestLen - 1 - n1, 11);
    const h = Math.max(T.cornerSlice[cp * 24 + sp], T.edgeSlice[ep * 24 + sp]);
    const last = n1 ? Math.floor(path1[n1 - 1] / 3) : -1;
    for (let d = h; d <= most; d++) {
      if (!search2(cp, ep, sp, 0, d, last)) continue;
      best = [...path1.slice(0, n1), ...path2.slice(0, d)];
      bestLen = n1 + d;
      return;
    }
  };

  const search1 = (t: number, f: number, s: number, n: number, togo: number, last: number): void => {
    if (togo === 0) {
      // Ending on a phase-2 move means a shorter phase 1 reached the same cube, and was tried already.
      if (t === 0 && f === 0 && s === 0 && (n === 0 || !IN_P2.has(path1[n - 1]))) phase2(n);
      return;
    }
    for (let m = 0; m < 18; m++) {
      const face = Math.floor(m / 3);
      if (face === last || face === last - 3) continue;
      const t2 = T.twist[t * 18 + m], f2 = T.flip[f * 18 + m], s2 = T.slice[s * 18 + m];
      if (Math.max(T.twistSlice[t2 * N_SLICE + s2], T.flipSlice[f2 * N_SLICE + s2]) >= togo) continue;
      path1[n] = m;
      search1(t2, f2, s2, n + 1, togo - 1, face);
      if (done()) return;
    }
  };

  const t0 = twistOf(cube), f0 = flipOf(cube), s0 = sliceOf(cube);
  for (let d = Math.max(T.twistSlice[t0 * N_SLICE + s0], T.flipSlice[f0 * N_SLICE + s0]); d < bestLen; d++) {
    search1(t0, f0, s0, 0, d, -1);
    if (done()) break;
  }
  if (!best) throw new Error('no solution: the cube is not solvable');
  return (best as number[]).map(toMove);
}
