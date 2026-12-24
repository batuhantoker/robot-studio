/** A multi-series line chart on canvas: axes, a legend that hides series, and a crosshair reading every series. */
import { h, replace } from '../../dom/h';
import { type AxisOptions, timeAxis, valueAxis, yTicks } from './axes';
import type { Series } from './series';

export interface ChartOptions extends AxisOptions {
  digits?: number;
}

const PAD = { left: 38, right: 8, top: 7, bottom: 17 };

export class LineChart {
  readonly el: HTMLElement;
  hovering = false;
  /** Tells other charts on the same time axis where the crosshair is. */
  onHover: ((t: number | null) => void) | null = null;
  private readonly canvas = h('canvas');
  private readonly legend = h('div.chart-legend');
  private readonly tip = h('div.chart-tip', { hidden: true });
  private readonly off = new Set<string>();
  private series: Series[] = [];
  private t: number[] = [];
  private span: [number, number] | null = null;
  private legendKey = '';
  private playhead: number | null = null;
  private band: [number, number] | undefined;
  private cross: number | null = null;
  private toTime = (_x: number) => 0;

  constructor(private readonly opts: ChartOptions = {}) {
    this.el = h('div.chart', {}, this.canvas, this.legend, this.tip);
    this.canvas.addEventListener('pointermove', (e) => this.point(e));
    this.canvas.addEventListener('pointerleave', () => this.leave());
  }

  /** `span` fixes the time axis; by default it runs from the first sample to the last. */
  setData(t: number[], series: Series[], span: [number, number] | null = null): void {
    this.t = t;
    this.series = series;
    this.span = span;
    const key = series.map((s) => s.label).join('|');
    if (key !== this.legendKey) this.buildLegend(key);
    this.draw(null);
  }

  /** Show a crosshair driven by another chart. */
  mark(t: number | null): void {
    this.cross = t;
    this.draw(this.playhead);
  }

  draw(playhead: number | null, band: [number, number] | undefined = this.band): void {
    this.playhead = playhead;
    this.band = band;
    const c = this.canvas;
    const dpr = devicePixelRatio || 1;
    const [w, hgt] = [c.clientWidth || 360, c.clientHeight || 120];
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(hgt * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(hgt * dpr);
    }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hgt);
    if (!this.t.length) return;
    const shown = this.series.filter((s) => !this.off.has(s.label));
    const [x0, x1] = [PAD.left, w - PAD.right];
    const [top, bottom] = [PAD.top, hgt - PAD.bottom];
    const [t0, t1] = this.span ?? [this.t[0], this.t.at(-1)!];
    const x = (t: number) => x0 + ((t - t0) / (t1 - t0 || 1)) * (x1 - x0);
    this.toTime = (px) => t0 + ((px - x0) / (x1 - x0 || 1)) * (t1 - t0);

    const ticks = yTicks(shown, this.opts, band);
    const [lo, hi] = [ticks[0], ticks.at(-1)!];
    const y = (v: number) => bottom - ((v - lo) / (hi - lo || 1)) * (bottom - top);

    g.font = '9.5px JetBrains Mono, monospace';
    valueAxis(g, ticks, y, x0, x1);
    timeAxis(g, x, t0, t1, bottom, this.opts);
    if (band) {
      g.fillStyle = 'rgba(214,24,43,0.06)';
      g.fillRect(x0, top, x1 - x0, Math.max(y(band[1]) - top, 0));
      g.fillRect(x0, y(band[0]), x1 - x0, Math.max(bottom - y(band[0]), 0));
    }

    g.save();
    g.beginPath();
    g.rect(x0, top - 1, x1 - x0, bottom - top + 2);
    g.clip();
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    const n = this.t.length;
    // More points than pixels only costs time.
    const stride = Math.max(1, Math.floor(n / ((x1 - x0) * 1.5)));
    for (const s of shown) {
      g.strokeStyle = s.color;
      g.setLineDash(s.dashed ? [4, 3] : []);
      g.beginPath();
      let pen = false;
      for (let i = 0; i < n; i += i + stride >= n && i !== n - 1 ? n - 1 - i : stride) {
        const v = s.values[i];
        if (!Number.isFinite(v)) { pen = false; continue; }
        if (pen) g.lineTo(x(this.t[i]), y(v));
        else g.moveTo(x(this.t[i]), y(v));
        pen = true;
      }
      g.stroke();
    }
    g.restore();
    g.setLineDash([]);
    g.lineWidth = 1;
    if (playhead !== null) this.rule(g, x(playhead), '#d6182b', top, bottom);
    if (this.cross !== null) this.rule(g, x(this.cross), '#3a3e45', top, bottom);
  }

  private rule(g: CanvasRenderingContext2D, px: number, color: string, top: number, bottom: number): void {
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(Math.round(px) + 0.5, top);
    g.lineTo(Math.round(px) + 0.5, bottom);
    g.stroke();
  }

  private buildLegend(key: string): void {
    this.legendKey = key;
    this.off.clear();
    const keys = this.series.length < 2 ? [] : this.series.map((s) => {
      const line = h('i', { style: `border-top:2px ${s.dashed ? 'dashed' : 'solid'} ${s.color}` });
      const b = h('button', { title: s.name ?? s.label, onclick: () => {
        if (!this.off.delete(s.label)) this.off.add(s.label);
        b.classList.toggle('off', this.off.has(s.label));
        this.draw(this.playhead);
      } }, line, s.label);
      return b;
    });
    replace(this.legend, ...keys);
  }

  private point(e: PointerEvent): void {
    if (!this.t.length) return;
    const r = this.canvas.getBoundingClientRect();
    const want = this.toTime(e.clientX - r.left);
    let i = 0;
    for (let k = 1; k < this.t.length; k++) if (Math.abs(this.t[k] - want) < Math.abs(this.t[i] - want)) i = k;
    this.hovering = true;
    this.cross = this.t[i];
    this.draw(this.playhead);
    this.onHover?.(this.t[i]);
    this.readout(i, e.clientX, r);
  }

  private leave(): void {
    this.hovering = false;
    this.cross = null;
    this.tip.hidden = true;
    this.draw(this.playhead);
    this.onHover?.(null);
  }

  private readout(i: number, px: number, r: DOMRect): void {
    const digits = this.opts.digits ?? 2;
    const end = this.span?.[1] ?? 0;
    const when = this.opts.rolling ? `${(this.t[i] - end).toFixed(1)} s` : this.opts.xUnit ? `${this.t[i]} ${this.opts.xUnit}` : `${this.t[i].toFixed(2)} s`;
    replace(this.tip, h('div.cap.mu', {}, when), ...this.series.filter((s) => !this.off.has(s.label)).map((s) => {
      const v = s.values[i];
      return h('div.chart-tip-row', {}, h('i', { style: `border-top:2px ${s.dashed ? 'dashed' : 'solid'} ${s.color}` }),
        h('b', {}, Number.isFinite(v) ? `${v.toFixed(digits)}${s.unit ? ` ${s.unit}` : ''}` : '–'), h('span', {}, s.name ?? s.label));
    }));
    this.tip.hidden = false;
    const { offsetWidth: w, offsetHeight: hgt } = this.tip;
    this.tip.style.left = `${px + 14 + w > innerWidth - 8 ? px - w - 14 : px + 14}px`;
    this.tip.style.top = `${Math.max(8, Math.min(r.top, innerHeight - hgt - 8))}px`;
  }
}
