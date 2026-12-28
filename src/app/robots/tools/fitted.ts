/** Which tool a catalog arm wears: that of its place on the stage, else as its kind was left. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { fixedTool, ownTool } from '../../../cad/assembly/mjcf/own-tools';
import { isEffectorKind } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { BARE } from '../../../core/site/robots/fields';
import type { Settings } from '../../../core/site/types';
import { loadTools, saveTools } from '../../library/storage';
import type { LibraryEntry, TwinRef } from '../../state/types';

const tools = loadTools();

/** Whether the flange of an arm is free for one of the studio's tools. */
export const takesTool = (catalogId: string): boolean => !ownTool(catalogId) && !fixedTool(catalogId) && !!armFit(catalogId);

/** `set` are the settings of its place. */
export function fittedTool(catalogId: string, { tool }: Settings = {}): EffectorKind | null {
  if (!takesTool(catalogId) || tool === BARE) return null;
  return isEffectorKind(tool) ? tool : tools[catalogId] ?? null;
}

const variants = new WeakMap<LibraryEntry, Map<string, LibraryEntry>>();

/** What to load for a robot at a place with these settings: the same object each time, and another one for another tool. */
export function equipped(entry: LibraryEntry, set?: Settings): LibraryEntry {
  const { catalogId } = entry, kind = catalogId ? fittedTool(catalogId, set) : null;
  if (!catalogId || kind === fittedTool(catalogId)) return entry;
  const all = variants.get(entry) ?? new Map<string, LibraryEntry>(), its = all.get(String(kind)) ?? { ...entry, wears: kind };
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
