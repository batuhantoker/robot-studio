/** A stage with several robots persists in localStorage; a lone robot starts fresh on reload, as it always has. */
import { differing } from '../../core/site/edit/change';
import { PLACE } from '../../core/site/robots/fields';
import type { LibraryEntry, Parked, RobotBase, SceneRobot, StudioState } from '../state/types';
import { freshRobot, isParked, park } from './others/parked';

const KEY = 'robot-studio.scene.v1';
export const MAIN_KEY = 'main';

export interface SavedScene {
  activeKey: string;
  /** What the robot in control was doing. */
  own: Parked | null;
  robots: SceneRobot[];
}

const isBase = (b: unknown): b is RobotBase =>
  !!b && typeof b === 'object' && (['x', 'y', 'yaw'] as const).every((k) => Number.isFinite((b as RobotBase)[k]));

const fromCatalog = (id: unknown): boolean => /^(cad|prosthesis):/.test(String(id));
const lacksCatalog = (library: LibraryEntry[]): boolean => !library.some((e) => fromCatalog(e.id));
const needsCatalog = (id: unknown, library: LibraryEntry[]): boolean => fromCatalog(id) || !!library.find((e) => e.id === id)?.build;

/** Whether the saved stage is this tab's: one with a single robot must not clear another tab's. */
let ours = false;
/** The saved stage needs the catalog, which couldn't be read: it is kept for the next visit. */
let waits = false;

/** The saved stage, when at least two of its robots are still in the library. */
export function restoreScene(library: LibraryEntry[]): SavedScene | null {
  let raw: Partial<SavedScene> | null;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
  const stored = Array.isArray(raw?.robots) ? raw.robots : [];
  waits = lacksCatalog(library) && stored.some((r) => needsCatalog(r?.entryId, library));
  if (waits) return null;
  const ids = new Set(library.map((e) => e.id));
  const keys = new Set<string>();
  const robots: SceneRobot[] = [];
  for (const r of stored) {
    if (typeof r?.key !== 'string' || keys.has(r.key) || !ids.has(r.entryId) || !isBase(r.base)) continue;
    keys.add(r.key);
    const { x, y, yaw } = r.base, set = r.set && typeof r.set === 'object' ? differing(PLACE, r.set) : {};
    robots.push({ key: r.key, entryId: r.entryId, base: { x, y, yaw }, ...(Object.keys(set).length && { set }), parked: isParked(r.parked) ? { ...freshRobot(), ...r.parked } : null });
  }
  if (robots.length < 2) return null;
  ours = true;
  const activeKey = keys.has(raw!.activeKey!) ? raw!.activeKey! : robots[0].key;
  const own = robots.find((r) => r.key === activeKey)!.parked;
  return { activeKey, own, robots: robots.map((r) => (r.key === activeKey ? { ...r, parked: null } : r)) };
}

export function saveScene(s: StudioState): void {
  const { activeKey } = s, robots = s.scene.map((r) => (r.key === activeKey ? { ...r, parked: park(s) } : r)), several = robots.length > 1;
  if ((!several && !ours) || (waits && lacksCatalog(s.library))) return;
  ours = several;
  try {
    if (!several) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ activeKey, robots }));
  } catch {
    // Storage full or blocked: the stage still works, it just won't come back on reload.
  }
}
