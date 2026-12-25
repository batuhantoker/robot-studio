/** Which tool each catalog arm wears, and the address that shares what is shown: `?robot=…&tool=…`, or `?build=…` for a robot built from parts. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { fixedTool, ownTool } from '../../../cad/assembly/mjcf/own-tools';
import { isEffectorKind } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { catalog } from '../../library/catalog';
import { linkParams } from '../../library/link/built';
import { loadTools, saveTools } from '../../library/storage';
import type { Store } from '../../state/store';
import type { LibraryEntry, StudioState, TwinRef } from '../../state/types';

const tools = loadTools();

const params = () => (typeof location === 'undefined' ? null : new URLSearchParams(location.search));

function applyLink(): void {
  const q = params();
  const id = q?.get('robot')?.replace(/^cad:/, '');
  const kind = q?.get('tool');
  if (!id || !kind) return;
  if (isEffectorKind(kind)) tools[id] = kind;
  else if (kind === 'none') delete tools[id];
}
applyLink();

/** An arm that carries its own tool, or that no mount is known for, takes none. */
export const fittedTool = (catalogId: string): EffectorKind | null => (ownTool(catalogId) || !armFit(catalogId) ? null : tools[catalogId] ?? null);

/** Why a twin takes no tool, or null when one fits its flange. */
export function twinToolIssue(t: TwinRef): string | null {
  const carried = ownTool(t.catalogId)?.name ?? fixedTool(t.catalogId);
  if (carried) return `Carries its own ${carried}, kept as part of the CAD. Pick & place needs the original arm.`;
  return armFit(t.catalogId)?.mounts.some((m) => m.limb === t.chainIndex) ? null : 'This limb has no measured tool mount, so no tool fits it.';
}

/** What the address has to say for the robot to come back as it is; null when a plain visit or the saved stage does. */
function linkOf(s: StudioState): [string, string][] | null {
  const entry = s.library.find((e) => e.id === s.activeId);
  if (!entry || s.scene.length !== 1) return null;
  if (entry.build) return linkParams({ ...entry, build: entry.build }, catalog());
  const kind = entry.catalogId ? fittedTool(entry.catalogId) : null;
  return kind && [['robot', entry.id], ['tool', kind]];
}

const OURS = ['tool', 'build'];

/** Keeps the address a link to what is shown: a lone fitted or built robot reloads as it is, and a stage comes back from its own save. */
function writeLink(s: StudioState): void {
  const q = params(), link = linkOf(s);
  if (!q || (!link && !OURS.some((k) => q.has(k)))) return;
  for (const k of [...OURS, 'robot', 'for', 'name']) q.delete(k);
  for (const [k, v] of link ?? []) q.set(k, v);
  const search = q.toString() && `?${q.toString().replaceAll('%3A', ':')}`;
  if (search === location.search && history.state?.entry === s.activeId) return;
  try {
    history.replaceState({ entry: s.activeId }, '', `${location.pathname}${search}${location.hash}`);
  } catch {
    // Safari allows a hundred of these in half a minute.
  }
}

/** After a load: the tool that really compiled, so a failed refit doesn't leave the choice pointing at a tool that isn't there. */
export function settleTool(store: Store<StudioState>, catalogId: string, kind: EffectorKind | null): void {
  if (fittedTool(catalogId) === kind) return;
  if (kind) tools[catalogId] = kind;
  else delete tools[catalogId];
  saveTools(tools);
  store.set({ library: [...store.state.library] });
  writeLink(store.state);
}

/** A new entry object makes every placement of this robot reload with the tool compiled in. */
export function fitTool(store: Store<StudioState>, entry: LibraryEntry, kind: EffectorKind | null): void {
  if (!entry.catalogId) return;
  if (kind) tools[entry.catalogId] = kind;
  else delete tools[entry.catalogId];
  saveTools(tools);
  store.set({ library: store.state.library.map((e) => (e === entry ? { ...e } : e)) });
  writeLink(store.state);
}

/** The list of robots may come late: until another robot is picked, a link that couldn't be opened can still be opened by a reload. */
export const bindToolLink = (store: Store<StudioState>) => store.on(['activeId', 'scene', 'library'], (s, changed) => (changed.has('activeId') || changed.has('scene') || linkOf(s)) && writeLink(s));
