/** What a chart draws: one line of values each, in a colour of its own. */
export interface Series {
  label: string;
  color: string;
  /** NaN breaks the line. */
  values: number[];
  dashed?: boolean;
  /** Full name and unit for the readout; the legend keeps to `label`. */
  name?: string;
  unit?: string;
}

// Checked for colour-blind separation and contrast against --paper in this order.
const COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
export const seriesColor = (i: number) => COLORS[i % COLORS.length];

/** Past the palette the hues repeat dashed, so no two joints share a line style. */
export const jointSeries = (k: number, label: string, values: number[], extra: Partial<Series> = {}): Series =>
  ({ label, values, color: seriesColor(k), dashed: k >= COLORS.length, ...extra });
