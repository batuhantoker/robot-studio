/** Lengths of time, and how often something happens, as the user reads them. */

/** On a clock: "0:42 min", "1:22 h". */
export function clock(seconds: number): string {
  const s = Math.floor(seconds + 1e-6), [big, small, unit] = s < 3600 ? [s / 60, s % 60, 'min'] : [s / 3600, (s % 3600) / 60, 'h'];
  return `${Math.floor(big)}:${String(Math.floor(small)).padStart(2, '0')} ${unit}`;
}

/** How long something takes: "1.7 s", "58 s", "9:10 min". */
export const duration = (seconds: number): string =>
  seconds < 9.95 ? `${+seconds.toFixed(1)} s` : seconds < 99.5 ? `${Math.round(seconds)} s` : clock(Math.round(seconds));

/** So many an hour: "160", "6.5". */
export const hourly = (rate: number): string => String(rate < 9.95 ? +rate.toFixed(1) : Math.round(rate));
