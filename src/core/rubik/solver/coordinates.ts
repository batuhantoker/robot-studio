/** The cube as six numbers, each one part of its state, and for every number a cube that has it. */
import { type CubieCube, solvedCube } from '../cube';

export const N_TWIST = 2187;
export const N_FLIP = 2048;
export const N_SLICE = 495;
export const N_PERM8 = 40320;
export const N_PERM4 = 24;

const C = (n: number, k: number): number => {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return Math.round(r);
};

function rank(p: ArrayLike<number>, n: number): number {
  let r = 0;
  for (let i = 0; i < n; i++) {
    let c = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) c++;
    r = r * (n - i) + c;
  }
  return r;
}

function unrank(r: number, n: number): number[] {
  const c = new Array<number>(n);
  for (let i = n - 1; i >= 0; i--) {
    c[i] = r % (n - i);
    r = Math.floor(r / (n - i));
  }
  const pool = Array.from({ length: n }, (_, i) => i);
  return c.map((k) => pool.splice(k, 1)[0]);
}

export const twistOf = (c: CubieCube) => c.co.slice(0, 7).reduce((t, o) => 3 * t + o, 0);
export const flipOf = (c: CubieCube) => c.eo.slice(0, 11).reduce((t, o) => 2 * t + o, 0);

/** Which four slots hold the FR FL BL BR edges, in the combinatorial number system (0 when they are home). */
export function sliceOf(c: CubieCube): number {
  let a = 0;
  let x = 0;
  for (let j = 11; j >= 0; j--) if (c.ep[j] >= 8) a += C(11 - j, ++x);
  return a;
}

export const cornerPermOf = (c: CubieCube) => rank(c.cp, 8);
export const edgePermOf = (c: CubieCube) => rank(c.ep, 8);
export const slicePermOf = (c: CubieCube) => rank(c.ep.slice(8).map((e) => e - 8), 4);

export function withTwist(t: number): CubieCube {
  const c = solvedCube();
  let s = 0;
  for (let i = 6; i >= 0; i--) {
    c.co[i] = t % 3;
    s += c.co[i];
    t = Math.floor(t / 3);
  }
  c.co[7] = (3 - (s % 3)) % 3;
  return c;
}

export function withFlip(f: number): CubieCube {
  const c = solvedCube();
  let s = 0;
  for (let i = 10; i >= 0; i--) {
    c.eo[i] = f % 2;
    s += c.eo[i];
    f = Math.floor(f / 2);
  }
  c.eo[11] = s % 2;
  return c;
}

export function withSlice(a: number): CubieCube {
  const c = solvedCube();
  const slots: number[] = [];
  for (let k = 4; k >= 1; k--) {
    let v = k - 1;
    while (C(v + 1, k) <= a) v++;
    a -= C(v, k);
    slots.push(11 - v);
  }
  c.ep.fill(-1);
  slots.forEach((j, i) => (c.ep[j] = 8 + i));
  let other = 0;
  for (let j = 0; j < 12; j++) if (c.ep[j] < 0) c.ep[j] = other++;
  return c;
}

export function withCornerPerm(r: number): CubieCube {
  const c = solvedCube();
  c.cp = unrank(r, 8);
  return c;
}

export function withEdgePerm(r: number): CubieCube {
  const c = solvedCube();
  c.ep = [...unrank(r, 8), 8, 9, 10, 11];
  return c;
}

export function withSlicePerm(r: number): CubieCube {
  const c = solvedCube();
  c.ep = [0, 1, 2, 3, 4, 5, 6, 7, ...unrank(r, 4).map((e) => e + 8)];
  return c;
}
