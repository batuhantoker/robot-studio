/** Which tool each catalog arm wears: as it was left, unless the address says otherwise with `?robot=…&tool=…`. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { fixedTool, ownTool } from '../../../cad/assembly/mjcf/own-tools';
import { isEffectorKind } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { loadTools, saveTools } from '../../library/storage';
import type { TwinRef } from '../../state/types';

const tools = loadTools();

function applyLink(): void {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
  const id = q?.get('robot')?.replace(/^cad:/, '');
  const kind = q?.get('tool');
  if (!id || !kind) return;
  if (isEffectorKind(kind)) tools[id] = kind;
  else if (kind === 'none') delete tools[id];
}
applyLink();

/** An arm that carries its own tool, or that no mount is known for, takes none. */
export const fittedTool = (catalogId: string): EffectorKind | null => (ownTool(catalogId) || !armFit(catalogId) ? null : tools[catalogId] ?? null);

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
