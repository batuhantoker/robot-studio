/** Weights, lengths and lists the way a person says them. */

/** A weight somebody stated, to 10 g. */
export const kg = (v: number): string => `${+v.toFixed(2)} kg`;

/** A weight that was added up: as round as it can be while it still reads as more than `limit`. */
export function sum(v: number, limit = -Infinity): string {
  let digits = v < 1 ? 2 : v < 10 ? 1 : 0;
  while (digits < 3 && +v.toFixed(digits) <= limit) digits++;
  return `${+v.toFixed(digits)} kg`;
}

/** The force a weight presses with; what is left of one is never rounded up. */
export const newtons = (v: number, left = false): string => `${Math[left ? 'floor' : 'round'](v * 9.81)} N`;

export const cm = (m: number): string => `${Math.max(1, Math.round(100 * m))} cm`;

export const capital = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** "the arm, its control box and 5 kg" */
export function list(items: string[], last: 'and' | 'or' = 'and'): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ${last} ${items[items.length - 1]}`;
}
