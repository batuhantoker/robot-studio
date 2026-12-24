/** User robots persist in localStorage as studio JSON (the same shape the export writes). */
import { type RobotBuild, parseBuild } from '../../core/build/recipe';
import { toStudioDict } from '../../core/robot/io/export';
import { parseRobot } from '../../core/robot/schema/parse';
import { isEffectorKind } from '../../core/robot/effectors/kinds';
import type { EffectorKind, RobotSpec } from '../../core/robot/schema/types';
import type { TwinRef } from '../state/types';

const KEY = 'robot-studio.mine.v1';
const TOOLS_KEY = 'robot-studio.tools.v1';

/** Drawn joint by joint, or built from robots of the library. */
export type SavedRobot = { id: string; spec: RobotSpec; twin?: TwinRef } | SavedBuild;

export interface SavedBuild {
  id: string;
  title: string;
  build: RobotBuild;
}

export function loadMine(): SavedRobot[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as { id: string; spec: unknown; twin?: TwinRef; title?: string; build?: unknown }[];
    return raw.flatMap((r): SavedRobot[] => {
      const build = parseBuild(r.build);
      if (build) return [{ id: r.id, title: String(r.title ?? 'Robot'), build }];
      try {
        return [{ id: r.id, spec: parseRobot(r.spec), twin: r.twin }];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

let saved = true;

/** Whether the user's robots are all in the browser's storage. When it is full or blocked they last for this visit. */
export const mineSaved = (): boolean => saved;

export function saveMine(robots: SavedRobot[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(robots.map((r) => ('build' in r ? r : { id: r.id, spec: toStudioDict(r.spec), twin: r.twin }))));
    saved = true;
  } catch {
    saved = false;
  }
}

/** Tools fitted to catalog arms, by catalog id. */
export function loadTools(): Record<string, EffectorKind> {
  try {
    const raw = JSON.parse(localStorage.getItem(TOOLS_KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(raw).filter((e): e is [string, EffectorKind] => isEffectorKind(e[1])));
  } catch {
    return {};
  }
}

export function saveTools(tools: Record<string, EffectorKind>): void {
  try {
    localStorage.setItem(TOOLS_KEY, JSON.stringify(tools));
  } catch {
    // Storage full or blocked: the tool stays for this visit and the address still carries it.
  }
}
