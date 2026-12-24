/** A line of Pilot's legend: the keys, and what they do. */
import { h } from '../dom/h';

export const key = (keys: string, what: string) => h('span.pilot-key', {}, ...keys.split(' ').map((k) => h('kbd', {}, k)), h('span.mu', {}, what));
