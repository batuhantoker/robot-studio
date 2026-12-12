/** Value noise for the airfield's ground and where its trees grow; deterministic, so every visit is the same place. */

const hash = (x: number, y: number): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const fade = (t: number) => t * t * (3 - 2 * t);

export function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = fade(x - ix), fy = fade(y - iy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Octaves of noise, 0..1. */
export function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0, amp = 0.5, total = 0, f = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * f + i * 17.3, y * f - i * 9.1);
    total += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / total;
}

export const smoothstep = (a: number, b: number, x: number) => fade(Math.min(Math.max((x - a) / (b - a), 0), 1));

/** A repeatable random stream. */
export function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Value noise in GLSL, for detail finer than the ground mesh. */
export const NOISE_GLSL = /* glsl */ `
float flightHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float flightNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(flightHash(i), flightHash(i + vec2(1.0, 0.0)), u.x), mix(flightHash(i + vec2(0.0, 1.0)), flightHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`;
