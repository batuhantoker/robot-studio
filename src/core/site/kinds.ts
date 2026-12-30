/** Every kind of item there is, by group. A new kind goes into the list of its group. */
import { BELTS } from './belts/all';
import { BUILDING } from './building/all';
import type { ChoiceField, Choices, Field, GroupId, Kind, Made, NumberField, Solid, When } from './kind';
import { MACHINES } from './machines/all';
import { PEOPLE } from './people/all';
import { STORAGE } from './storage/all';
import type { Item, Path, Setting, Settings } from './types';

export const GROUPS: readonly { id: GroupId; label: string; kinds: readonly Kind[] }[] = [
  { id: 'belts', label: 'Conveyors', kinds: BELTS },
  { id: 'machines', label: 'Machines', kinds: MACHINES },
  { id: 'people', label: 'People and trucks', kinds: PEOPLE },
  { id: 'storage', label: 'Storage', kinds: STORAGE },
  { id: 'building', label: 'Building', kinds: BUILDING },
];

const KINDS = new Map(GROUPS.flatMap((g) => g.kinds).map((k) => [k.id, k]));

export const kindOf = (id: string): Kind | undefined => KINDS.get(id);

/** Within its limits; one that goes in whole steps, such as a number of levels, stays on them. */
function within({ min, max, step }: NumberField, v: number): number {
  const on = Number.isInteger(step) && Number.isInteger(min) ? min + Math.round((v - min) / step) * step : v;
  return Math.min(Math.max(on, min), max);
}

type Raw = Readonly<Record<string, unknown>>;

/** What there is to choose from for an item that is set like this. */
export const choicesOf = (f: ChoiceField, set: Raw): Choices => f.of?.(set) ?? f;

/** How a field starts there. */
export const startOf = (f: Field, set: Raw): Setting => (f.type === 'choice' ? choicesOf(f, set).start : f.start);

/** The value of a setting, or how its field starts if it takes no such value. */
export function fitting(kind: Pick<Kind, 'fields'>, key: string, set: Raw): Setting {
  const f = kind.fields[key], v = set[key];
  if (f.type === 'number') return typeof v === 'number' && Number.isFinite(v) ? within(f, v) : f.start;
  if (f.type === 'switch') return typeof v === 'boolean' ? v : f.start;
  if (f.type === 'choice') return choicesOf(f, set).options.some(([o]) => o === v) ? (v as string) : startOf(f, set);
  return typeof v === 'string' ? v : f.start;
}

/** Without corners that stand on the one before; at least two are left, or it isn't a path. */
function corners(path: Path): Path | undefined {
  const left = path.filter(([x, y], i) => !i || Math.hypot(x - path[i - 1][0], y - path[i - 1][1]) > 0.01);
  return left.length > 1 ? left : undefined;
}

/** Whether something is of use to an item that is set like this. */
export const isUsed = (when: When | undefined, set: Settings): boolean => !when || (typeof when === 'function' ? when(set) : when.slice(1).some((v) => v === set[when[0]]));

/** An item as its kind reads it. */
export function made(kind: Pick<Kind, 'fields' | 'path' | 'drawn'>, item: Pick<Item, 'set' | 'path'>, gaps: readonly Solid[] = []): Made {
  const set: Settings = Object.fromEntries(Object.keys(kind.fields).map((k) => [k, fitting(kind, k, item.set)]));
  return { set, path: (isUsed(kind.drawn, set) && ((item.path && corners(item.path)) ?? kind.path)) || [], gaps };
}
