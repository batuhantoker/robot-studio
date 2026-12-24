/** Makes what a check answers with: a small bar, and what is wrong in words. */
import type { Finding, Gauge } from './types';

export const gauge = (value: number | null, limit: number | null, level: Gauge['level'] = 'ok'): Gauge => ({
  value,
  limit,
  fill: value === null || limit === null ? null : value < limit ? value / limit : 1,
  level,
});

export const stop = (part: Finding['part'], short: string, text: string): Finding => ({ level: 'stop', part, text, short });
export const care = (part: Finding['part'], short: string, text: string): Finding => ({ level: 'care', part, text, short });
