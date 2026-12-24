/** Reads a site that was saved or sent, by this version or another: what it doesn't know or can't be is left out. */
import { differing, newId } from './edit/change';
import { kindOf } from './kinds';
import type { Item, Path, Site, Spot } from './types';

/** Nobody builds a site like this by hand; a link might ask for it. */
export const LIMITS = { items: 400, corners: 64, far: 500, name: 60 };

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const within = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= LIMITS.far;
const named = (v: unknown): string => (typeof v === 'string' ? v.trim().slice(0, LIMITS.name) : '');

const spotOf = (v: unknown): Spot | null => (isObject(v) && within(v.x) && within(v.y) && within(v.yaw) ? { x: v.x, y: v.y, yaw: v.yaw } : null);

function pathOf(v: unknown): Path | undefined {
  const ok = Array.isArray(v) && v.length > 1 && v.length <= LIMITS.corners && v.every((p) => Array.isArray(p) && p.length === 2 && p.every(within));
  return ok ? v.map(([x, y]) => [x, y] as const) : undefined;
}

export function readSite(raw: unknown): Site | null {
  if (!isObject(raw) || !Array.isArray(raw.items)) return null;
  const items: Item[] = [];
  for (const v of raw.items.slice(0, LIMITS.items)) {
    const kind = isObject(v) && typeof v.kind === 'string' ? kindOf(v.kind) : undefined, at = isObject(v) ? spotOf(v.at) : null;
    if (!kind || !at || (kind.single && items.some((i) => i.kind === kind.id))) continue;
    const right = typeof v.id === 'string' && v.id.startsWith(`${kind.id}-`) && /^[1-9]\d{0,5}$/.test(v.id.slice(kind.id.length + 1)) && !items.some((i) => i.id === v.id);
    const name = named(v.name), path = kind.path && pathOf(v.path);
    items.push({ id: right ? v.id : newId({ items }, kind.id), kind: kind.id, at, set: isObject(v.set) ? differing(kind, v.set) : {}, ...(name && { name }), ...(path && { path }) });
  }
  return { id: named(raw.id) || 'stage', name: named(raw.name) || 'My stage', items };
}
