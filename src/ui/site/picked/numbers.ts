/** Numbers as the settings show them, and as people type them. */
import type { NumberField } from '../../../core/site/kind';

/** The finest that is kept of what is typed. */
const DIGITS = 3;

/** How many decimals a number needs. */
export const decimals = (v: number): number => (String(+v.toFixed(DIGITS)).split('.')[1] ?? '').length;

/** With just so many decimals, a real minus, and none before a zero. */
export const fixed = (v: number, digits: number): string => v.toFixed(digits).replace(/^-(0\.?0*$)?/, (_, zero?: string) => zero ?? '−');

/** With all the decimals it needs, and `least` at the fewest. */
export const shown = (v: number, least = 0): string => fixed(v, Math.max(least, decimals(v)));

export const withUnit = (text: string, unit: NumberField['unit']): string => (unit === '°' ? `${text}°` : `${text} ${unit}`.trim());

/** What a box takes: "0.5 to 12 m". */
export const limits = ({ min, max, unit }: NumberField): string => withUnit(`${shown(min)} to ${shown(max)}`, unit);

/** A number as someone types it: with a comma, and its unit behind it if they like. Null when it is none. */
export function read(typed: string): number | null {
  const text = typed.trim().replace(/^[−–]/, '-').replace(',', '.').replace(/\s*(m\/s|\/min|kg|m|s|°|%)$/i, '');
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(text) ? +Number(text).toFixed(DIGITS) : null;
}

/** So many steps on or back from a value; one between two steps goes to the next of them first. */
export function stepped({ min, max, step }: NumberField, v: number, by: number): number {
  const at = (v - min) / step, on = by > 0 ? Math.floor(at + 1e-6) : Math.ceil(at - 1e-6);
  return Math.min(Math.max(+(min + (on + by) * step).toFixed(6), min), max);
}

/** A turn as it is read, from 0 to under 360, to a tenth of a degree. */
export const degrees = (yaw: number): number => +((((yaw * 180) / Math.PI) % 360) + 360).toFixed(1) % 360;

/** Back into radians, to either side of 0. */
export function yawOf(deg: number): number {
  const turn = ((deg % 360) + 360) % 360;
  return ((turn > 180 ? turn - 360 : turn) * Math.PI) / 180;
}
