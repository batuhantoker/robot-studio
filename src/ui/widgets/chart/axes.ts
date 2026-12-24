/** The axes of a chart: round ticks over the range of its values, the grid lines and the labels. */
import type { Series } from './series';

export interface AxisOptions {
  /** The y axis never spans less, so a resting signal reads flat instead of magnifying noise. */
  minSpan?: number;
  /** The signal can't go below this (a speed), so the axis doesn't either. */
  floor?: number;
  /** Nor above this (a score out of 100). */
  ceiling?: number;
  /** Time counts back from the newest sample at the right edge. */
  rolling?: boolean;
  /** Unit of the x axis, when it isn't seconds. */
  xUnit?: string;
}

/** Round axis ticks covering [lo, hi]; the range snaps to them, so the scale holds still while data moves inside it. */
export function niceTicks(lo: number, hi: number, count = 4): number[] {
  const raw = (hi - lo) / Math.max(count - 1, 1) || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw * (1 - 1e-9))! * mag;
  const first = Math.floor(lo / step + 1e-9), last = Math.ceil(hi / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(10)));
}

const tick = (v: number) => (Math.abs(v) >= 1e4 ? v.toExponential(0) : String(Number(v.toPrecision(4))));

export function yTicks(shown: Series[], opts: AxisOptions, band?: [number, number]): number[] {
  let [lo, hi] = [Infinity, -Infinity];
  for (const s of shown) {
    for (const v of s.values) {
      if (!Number.isFinite(v)) continue;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  if (band) [lo, hi] = [Math.min(lo, band[0]), Math.max(hi, band[1])];
  if (lo > hi) [lo, hi] = [0, 0];
  const min = opts.minSpan ?? 0;
  if (hi - lo < min) [lo, hi] = [(lo + hi - min) / 2, (lo + hi + min) / 2];
  const { floor } = opts;
  if (floor !== undefined && lo < floor + min) [lo, hi] = [floor, Math.max(hi, floor + min)];
  if (opts.ceiling !== undefined) hi = Math.min(hi, opts.ceiling);
  return niceTicks(lo, hi);
}

export function valueAxis(g: CanvasRenderingContext2D, ticks: number[], y: (v: number) => number, x0: number, x1: number): void {
  g.textBaseline = 'middle';
  g.textAlign = 'right';
  g.lineWidth = 1;
  for (const v of ticks) {
    g.strokeStyle = v === 0 ? '#c3c7cd' : '#eef0f2';
    g.beginPath();
    g.moveTo(x0, Math.round(y(v)) + 0.5);
    g.lineTo(x1, Math.round(y(v)) + 0.5);
    g.stroke();
    g.fillStyle = '#7b8189';
    g.fillText(tick(v), x0 - 5, y(v));
  }
}

export function timeAxis(g: CanvasRenderingContext2D, x: (t: number) => number, t0: number, t1: number, bottom: number, opts: AxisOptions): void {
  g.fillStyle = '#7b8189';
  g.textBaseline = 'alphabetic';
  const rolling = !!opts.rolling;
  const ticks = rolling ? niceTicks(t0 - t1, 0, 4).filter((v) => v >= t0 - t1) : niceTicks(t0, t1, 4).filter((v) => v >= t0 && v <= t1);
  for (const v of ticks) {
    const px = x(rolling ? t1 + v : v);
    g.textAlign = px > x(t1) - 12 ? 'right' : px < x(t0) + 12 ? 'left' : 'center';
    g.fillText(rolling ? (v === 0 ? 'now' : `${tick(v)} s`) : `${tick(v)} ${opts.xUnit ?? 's'}`, px, bottom + 13);
  }
}
