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

interface Stored {
  id: string;
  spec?: unknown;
  twin?: TwinRef;
  title?: string;
  build?: unknown;
}

/** What the storage holds, by id; nothing when it can't be read. */
function stored(): Map<string, Stored> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return new Map((Array.isArray(raw) ? raw : []).filter((r): r is Stored => typeof r?.id === 'string').map((r) => [r.id, r]));
  } catch {
    return new Map();
  }
}

function readRobot(r: Stored): SavedRobot[] {
  try {
    const build = parseBuild(r.build);
    return [build ? { id: r.id, title: String(r.title ?? 'Robot'), build } : { id: r.id, spec: parseRobot(r.spec), twin: r.twin }];
  } catch {
    return [];
  }
}

const textOf = (r: SavedRobot): string => JSON.stringify('build' in r ? r : { id: r.id, spec: toStudioDict(r.spec), twin: r.twin });

/** The user's robots as this page first read or last saved them, by id. Whatever else the storage holds is from another tab. */
let own = new Map<string, string>();

export function loadMine(): SavedRobot[] {
  const robots = [...stored().values()].flatMap(readRobot);
  own = new Map(robots.map((r) => [r.id, own.get(r.id) ?? textOf(r)]));
  return robots;
}

let saved = true;

/** Whether the user's robots are all in the browser's storage. When it is full or blocked they last for this visit. */
export const mineSaved = (): boolean => saved;

/** Leaves alone what another tab has added or changed, unless it was changed here as well. */
export function saveMine(robots: SavedRobot[]): void {
  try {
    const there = stored(), mine = new Map(robots.map((r) => [r.id, textOf(r)]));
    const kept = [...mine].map(([id, text]) => (text === own.get(id) && there.has(id) ? JSON.stringify(there.get(id)) : text));
    const others = [...there.values()].filter((r) => !mine.has(r.id) && !own.has(r.id)).map((r) => JSON.stringify(r));
    localStorage.setItem(KEY, `[${[...kept, ...others].join()}]`);
    own = mine;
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
