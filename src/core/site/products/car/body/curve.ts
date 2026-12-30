/** Smooth lines through points, and shapes that run into each other with a round between them. */

export type Curve = (x: number) => number;

/** Through the points, whose x go up, without a jump in how it bends, so that no light breaks on it; straight on beyond its ends. */
export function curve(...points: readonly (readonly [x: number, y: number])[]): Curve {
  const n = points.length, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), bend = new Array<number>(n).fill(0), u = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const s = (xs[i] - xs[i - 1]) / (xs[i + 1] - xs[i - 1]), p = s * bend[i - 1] + 2, d = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) - (ys[i] - ys[i - 1]) / (xs[i] - xs[i - 1]);
    bend[i] = (s - 1) / p;
    u[i] = ((6 * d) / (xs[i + 1] - xs[i - 1]) - s * u[i - 1]) / p;
  }
  for (let i = n - 2; i > 0; i--) bend[i] = bend[i] * bend[i + 1] + u[i];
  const slope = (i: number, right: boolean) => {
    const h = xs[i + 1] - xs[i];
    return (ys[i + 1] - ys[i]) / h + (right ? (h / 6) * bend[i] : (-h / 6) * bend[i + 1]);
  };
  const first = slope(0, false), last = slope(n - 2, true);
  return (x) => {
    if (x <= xs[0]) return ys[0] + (x - xs[0]) * first;
    if (x >= xs[n - 1]) return ys[n - 1] + (x - xs[n - 1]) * last;
    let i = 1;
    while (x > xs[i]) i++;
    const h = xs[i] - xs[i - 1], a = (xs[i] - x) / h, b = 1 - a;
    return a * ys[i - 1] + b * ys[i] + (((a * a - 1) * a * bend[i - 1] + (b * b - 1) * b * bend[i]) * h * h) / 6;
  };
}

/** The larger of two distances, rounded over where they are nearer to each other than `r`: what is left of both shapes. */
export function both(a: number, b: number, r: number): number {
  const h = Math.max(r - Math.abs(a - b), 0) / r;
  return Math.max(a, b) + (h * h * h * r) / 6;
}

/** The smaller of two distances, filled in the same way: one shape or the other. */
export const either = (a: number, b: number, r: number): number => -both(-a, -b, r);

/** 0 up to `from`, 1 from `to` on, with a soft start and end. */
export function ease(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
