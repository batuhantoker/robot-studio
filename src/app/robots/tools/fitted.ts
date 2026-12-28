/** Which tool a robot wears: that of its place on the stage, else its own, or for an arm of the library as its kind was left. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { fixedTool, ownTool } from '../../../cad/assembly/mjcf/own-tools';
import { isEffectorKind } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { BARE } from '../../../core/site/robots/fields';
import type { Settings } from '../../../core/site/types';
import { loadTools, saveTools } from '../../library/storage';
import type { LibraryEntry, TwinRef } from '../../state/types';
import type { RobotSession } from '../session';

const tools = loadTools();

/** Whether the flange of an arm is free for one of the studio's tools. */
export const takesTool = (catalogId: string): boolean => !ownTool(catalogId) && !fixedTool(catalogId) && !!armFit(catalogId);

/** `set` are the settings of its place. */
export function fittedTool(catalogId: string, { tool }: Settings = {}): EffectorKind | null {
  if (!takesTool(catalogId) || tool === BARE) return null;
  return isEffectorKind(tool) ? tool : tools[catalogId] ?? null;
}

const tooled = (kind: EffectorKind): EffectorKind | null => (kind === 'flange' ? null : kind);

/** The tool of any robot at a place with these settings: null for a bare flange, undefined for one that can't have another there. */
export function toolAt({ catalogId, spec, twin }: LibraryEntry, set: Settings = {}): EffectorKind | null | undefined {
  if (catalogId) return takesTool(catalogId) ? fittedTool(catalogId, set) : undefined;
  if (!spec || spec.design?.bare || (twin && twinToolIssue(twin))) return undefined;
  return set.tool === BARE ? null : tooled(isEffectorKind(set.tool) ? set.tool : spec.effector);
}

/** What a robot that has loaded wears. */
export const wornBy = ({ spec, fitted }: Pick<RobotSession, 'spec' | 'fitted'>): EffectorKind | null => (spec ? tooled(spec.effector) : fitted);

const variants = new WeakMap<LibraryEntry, Map<string, LibraryEntry>>();

/** What to load for a robot at a place with these settings: the same object each time, and another one for another tool. */
export function equipped(entry: LibraryEntry, set?: Settings): LibraryEntry {
  const kind = toolAt(entry, set), { spec } = entry;
  if (kind === undefined || kind === toolAt(entry)) return entry;
  const all = variants.get(entry) ?? new Map<string, LibraryEntry>(), its = all.get(String(kind)) ?? { ...entry, ...(spec ? { spec: { ...spec, effector: kind ?? 'flange' } } : { wears: kind }) };
  variants.set(entry, all.set(String(kind), its));
  return its;
}

export function wear(catalogId: string, kind: EffectorKind | null): void {
  if (kind) tools[catalogId] = kind;
  else delete tools[catalogId];
  saveTools(tools);
}

/** Why a twin takes no tool, or null when one fits its flange. */
export function twinToolIssue(t: TwinRef): string | null {
  const carried = ownTool(t.catalogId)?.name ?? fixedTool(t.catalogId);
  if (carried) return `Carries its own ${carried}, kept as part of the CAD. Pick & place needs the original arm.`;
  return armFit(t.catalogId)?.mounts.some((m) => m.limb === t.chainIndex) ? null : 'This limb has no measured tool mount, so no tool fits it.';
}
