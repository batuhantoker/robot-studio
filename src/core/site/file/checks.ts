/** What values written down in a file have to be, said in words where they aren't that. */
import { listed, quoted } from './words';

/** Says what a value has to be, where it isn't that. */
export type Check = (v: unknown) => string | false;
export type Checks = Readonly<Record<string, Check>>;

const isNumber = (v: unknown, min: number, max: number): boolean => typeof v === 'number' && v >= min && v <= max;
export const number = (min: number, max: number, unit: string): Check => (v) => !isNumber(v, min, max) && `goes from ${min} to ${max} ${unit}`;
export const text = (most: number): Check => (v) => !(typeof v === 'string' && v.trim() && v.length <= most) && `is a text of up to ${most} letters`;
export const three = (min: number, max: number): Check => (v) => !(Array.isArray(v) && v.length === 3 && v.every((n) => isNumber(n, min, max))) && `is three numbers in metres${min > 0 ? ' above 0' : ''}, as in [0.6, 0.05, 1.7]`;
export const oneOf = (all: readonly string[]): Check => (v) => !all.includes(v as string) && `is ${listed(all, 'or')}`;
export const several = (one: Check, most: number, are: string): Check => (v) => !(Array.isArray(v) && v.length > 0 && v.length <= most && v.every((o) => !one(o))) && `is a list of ${are}`;
export const color: Check = (v) => !(typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) && 'is a color as in “#c9cdd1”';

/** What one of something is called, and several. */
export const NAMES: Checks = { name: text(40), one: text(30), many: text(30) };

/** Its fields in our own order, so that the same product is written the same way every time. */
export function read<T>(raw: Record<string, unknown>, checks: Checks, needs: readonly string[], who: string, wrong: string[]): T {
  for (const k of Object.keys(raw)) if (!Object.hasOwn(checks, k)) wrong.push(`${who} has no ${quoted(k)}. It has ${listed(Object.keys(checks))}.`);
  return Object.fromEntries(Object.entries(checks).flatMap(([k, check]) => {
    const v = raw[k], is = v === undefined ? needs.includes(k) && 'is missing' : check(v);
    if (is) wrong.push(v === undefined ? `${who} needs ${k}, which ${check(v)}.` : `${who}: ${k} ${is}, not ${quoted(v)}.`);
    return v === undefined ? [] : [[k, v]];
  })) as T;
}
