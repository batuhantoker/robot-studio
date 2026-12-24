/** What every move does to each coordinate, and the fewest moves left from a pair of them, worked out once. */
import { BASIC, type CubieCube, multiply } from '../cube';
import {
  N_FLIP, N_PERM4, N_PERM8, N_SLICE, N_TWIST, cornerPermOf, edgePermOf, flipOf, sliceOf, slicePermOf, twistOf,
  withCornerPerm, withEdgePerm, withFlip, withSlice, withSlicePerm, withTwist,
} from './coordinates';

/** Phase-2 moves as indices 3·face + turns − 1: U U2 U' D D2 D' R2 F2 L2 B2. */
export const P2 = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16];

/** coordinate × move → coordinate, for the moves listed (as indices 3·face + turns − 1). */
function moveTable(n: number, moves: number[], make: (i: number) => CubieCube, read: (c: CubieCube) => number): Uint16Array {
  const t = new Uint16Array(n * moves.length);
  for (let i = 0; i < n; i++) {
    const c = make(i);
    moves.forEach((m, k) => {
      let d = c;
      for (let q = 0; q <= m % 3; q++) d = multiply(d, BASIC[Math.floor(m / 3)]);
      t[i * moves.length + k] = read(d);
    });
  }
  return t;
}

/** Fewest moves to bring (a, b) home, filled breadth-first. */
function pruneTable(na: number, nb: number, ma: Uint16Array, mb: Uint16Array, nMoves: number): Int8Array {
  const t = new Int8Array(na * nb).fill(-1);
  t[0] = 0;
  let filled = 1;
  for (let depth = 0; filled < t.length; depth++) {
    for (let i = 0; i < t.length; i++) {
      if (t[i] !== depth) continue;
      const a = Math.floor(i / nb), b = i - a * nb;
      for (let m = 0; m < nMoves; m++) {
        const j = ma[a * nMoves + m] * nb + mb[b * nMoves + m];
        if (t[j] < 0) {
          t[j] = depth + 1;
          filled++;
        }
      }
    }
  }
  return t;
}

export interface Tables {
  twist: Uint16Array;
  flip: Uint16Array;
  slice: Uint16Array;
  corner2: Uint16Array;
  edge2: Uint16Array;
  slicePerm2: Uint16Array;
  twistSlice: Int8Array;
  flipSlice: Int8Array;
  cornerSlice: Int8Array;
  edgeSlice: Int8Array;
}

let cached: Tables | null = null;

/** About half a second the first time; the solver worker builds them off the main thread. */
export function tables(): Tables {
  if (cached) return cached;
  const all = Array.from({ length: 18 }, (_, i) => i);
  const twist = moveTable(N_TWIST, all, withTwist, twistOf);
  const flip = moveTable(N_FLIP, all, withFlip, flipOf);
  const slice = moveTable(N_SLICE, all, withSlice, sliceOf);
  const corner2 = moveTable(N_PERM8, P2, withCornerPerm, cornerPermOf);
  const edge2 = moveTable(N_PERM8, P2, withEdgePerm, edgePermOf);
  const slicePerm2 = moveTable(N_PERM4, P2, withSlicePerm, slicePermOf);
  return (cached = {
    twist, flip, slice, corner2, edge2, slicePerm2,
    twistSlice: pruneTable(N_TWIST, N_SLICE, twist, slice, 18),
    flipSlice: pruneTable(N_FLIP, N_SLICE, flip, slice, 18),
    cornerSlice: pruneTable(N_PERM8, N_PERM4, corner2, slicePerm2, P2.length),
    edgeSlice: pruneTable(N_PERM8, N_PERM4, edge2, slicePerm2, P2.length),
  });
}
