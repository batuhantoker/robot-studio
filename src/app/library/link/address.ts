/** Keeps the page's address a link to what is shown: `?robot=…&tool=…`, or `?build=…` for a robot built from parts. */
import { fittedTool } from '../../robots/tools/fitted';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';
import { catalog } from '../catalog';
import { linkParams } from './built';

/** What the address has to say for the robot to come back as it is; null when a plain visit or the saved stage does. */
function linkOf(s: StudioState): [string, string][] | null {
  const entry = s.library.find((e) => e.id === s.activeId);
  if (!entry || s.scene.length !== 1) return null;
  if (entry.build) return linkParams({ ...entry, build: entry.build }, catalog());
  const kind = entry.catalogId ? fittedTool(entry.catalogId, s.scene[0].set) : null;
  return kind && [['robot', entry.id], ['tool', kind]];
}

const OURS = ['tool', 'build'];

/** A lone fitted or built robot reloads as it is, and a stage comes back from its own save. */
export function writeLink(s: StudioState): void {
  if (typeof location === 'undefined') return;
  const q = new URLSearchParams(location.search), link = linkOf(s);
  if (!link && !OURS.some((k) => q.has(k))) return;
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

/** The list of robots may come late: until another robot is picked, a link that couldn't be opened can still be opened by a reload. */
export const bindAddress = (store: Store<StudioState>) => store.on(['activeId', 'scene', 'library'], (s, changed) => (changed.has('activeId') || changed.has('scene') || linkOf(s)) && writeLink(s));
