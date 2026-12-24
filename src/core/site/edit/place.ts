/** Where a new item goes: as near to a wanted spot as it stands clear of everything. */
import type { Vec3 } from '../../math/linear/vec';
import { into, out } from '../frames';
import type { Kind } from '../kind';
import { made } from '../kinds';
import { type Layout, solidsOn } from '../layout';
import type { Body } from '../run/behaviour';
import { covers, overlap } from '../solids';
import type { Settings, Spot } from '../types';

/** Items stand on a grid of this (m), and are looked for a place no further away than that. */
export const GRID = 0.1;
const FAR = 12;
/** Kept free around robots and people (m). */
const AIR = 0.3;

export const onGrid = (v: number): number => Math.round(v / GRID) * GRID;

export function clearAt({ items }: Layout, kind: Kind, at: Spot, bodies: readonly Body[], set: Settings = {}): boolean {
  const it = made(kind, { set }), [solids, opened] = [kind.solids(it), kind.opens?.(it) ?? []].map((all) => all.map((s) => ({ ...s, at: out(at, s.at) })));
  // A wall gives way to what opens it.
  const others = [...items.values()].flatMap((p) => {
    const gaps = p.kind.wall ? opened.filter((gap) => p.solids.some((s) => overlap(s, gap) > 0)).map((s) => ({ ...s, at: into(p.item.at, s.at) })) : [];
    return gaps.length ? solidsOn({ ...p, it: { ...p.it, gaps: [...p.it.gaps, ...gaps] } }) : p.solids;
  });
  return !solids.some((s) => (!s.mark && bodies.some((b) => covers(s, b.x, b.y, b.r + AIR))) || others.some((o) => overlap(s, o) > 0));
}

/** Rings around the spot, each a little further out; the spot itself when there is no room anywhere near. */
export function roomFor(site: Layout, kind: Kind, near: Spot, bodies: readonly Body[], set?: Settings): Spot {
  const from = { ...near, x: onGrid(near.x), y: onGrid(near.y) };
  for (let r = 0; r <= FAR; r += 0.4) {
    const n = Math.max(1, Math.round((2 * Math.PI * r) / 0.5));
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n, at = { ...from, x: onGrid(from.x + r * Math.cos(a)), y: onGrid(from.y + r * Math.sin(a)) };
      if (clearAt(site, kind, at, bodies, set)) return at;
    }
  }
  return from;
}

/** Where a ray meets the floor; null when it looks up, or only meets it far away. */
export function onFloor(from: Vec3, dir: Vec3, far = 200): { x: number; y: number } | null {
  const t = -from[2] / dir[2];
  return dir[2] < 0 && t >= 0 && t * Math.hypot(...dir) <= far ? { x: from[0] + t * dir[0], y: from[1] + t * dir[1] } : null;
}
