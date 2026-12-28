/** Create, duplicate, delete, import and export robots; user robots persist locally. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { limbQ } from '../../../core/chain/limbs/types';
import { toMjcf } from '../../../core/mjcf/writer/serial-arm';
import { toPythonDict, toStudioDict } from '../../../core/robot/io/export';
import { parseRobotJson } from '../../../core/robot/schema/json';
import { parseRobot } from '../../../core/robot/schema/parse';
import type { RobotSpec } from '../../../core/robot/schema/types';
import { blankRobot } from '../../../ui/builder/edit';
import { download } from '../../../ui/dom/download';
import type { LibraryActions } from '../../../ui/library/panel';
import { bodyFor } from '../../robots/body';
import { focusLimb } from '../../robots/focus';
import { restTwin } from '../../robots/load/twin-rest';
import type { RobotSession } from '../../robots/session';
import { activeEntry, switchTo } from '../../stage/scene';
import type { Store } from '../../state/store';
import type { LibraryEntry, StudioState, TwinRef } from '../../state/types';
import { loadCatalog } from '../catalog';
import { buildEntries, newRobotId, specEntry } from '../entries';
import { type SavedRobot, loadMine, mineSaved, saveMine } from '../storage';

const mineOf = (library: LibraryEntry[]): SavedRobot[] =>
  library.filter((e) => e.group === 'mine').flatMap(({ id, title, build, spec, twin }): SavedRobot[] => (build ? [{ id, title, build }] : spec ? [{ id, spec, twin }] : []));

export const persist = (library: LibraryEntry[]): void => saveMine(mineOf(library));

export interface Removed {
  title: string;
  undo(): void;
}

/** What to show for a robot that is gone: the user's next one, or the library robot it was made from. */
function after(gone: LibraryEntry, i: number, left: LibraryEntry[]): LibraryEntry {
  const own = left.filter((e) => e.group === 'mine'), source = gone.build?.base ?? gone.twin?.catalogId;
  return own[Math.min(i, own.length - 1)] ?? left.find((e) => source && e.catalogId === source) ?? left[0];
}

/** Takes the robot in control off the list and the stage, where another one that stands there takes over. `add` puts one beside others. */
export function removeRobot(store: Store<StudioState>, add: (entryId: string) => void): Removed {
  const { library, activeId, scene } = store.state, i = library.findIndex((e) => e.id === activeId), gone = library[i];
  const left = library.filter((e) => e !== gone), other = scene.find((r) => r.entryId !== activeId);
  persist(left);
  if (other) switchTo(store, other.key);
  store.set(other ? { library: left } : { library: left, activeId: after(gone, i, left).id });
  return {
    title: gone.title,
    undo() {
      const now = store.state.library, back = [...now.slice(0, i), gone, ...now.slice(i)];
      persist(back);
      store.set(other ? { library: back } : { library: back, activeId: gone.id });
      if (other) add(gone.id);
    },
  };
}

/** The source's own name, with the limb when it has several, kept apart from twins already made of it. */
export function twinName(title: string, limb: string | null, taken: string[]): string {
  const base = limb ? `${title}, ${limb}` : title;
  for (let i = 1; ; i++) {
    const name = `${base} (editable${i > 1 ? ` ${i}` : ''})`;
    if (!taken.includes(name)) return name;
  }
}

/** `rest` changes with it. */
export function addMine(store: Store<StudioState>, spec: RobotSpec, twin?: TwinRef, rest: Partial<StudioState> = {}): string {
  const id = newRobotId();
  const library = [specEntry(id, 'mine', spec, twin), ...store.state.library];
  persist(library);
  store.set({ library, activeId: id, ...rest });
  return id;
}

export function libraryActions(store: Store<StudioState>, onError: (m: string) => void, session: () => RobotSession | null): Omit<LibraryActions, 'forJob' | 'build' | 'remove'> {
  const active = () => activeEntry(store.state);
  return {
    create: () => addMine(store, parseRobot(blankRobot())),
    duplicate: () => {
      const entry = active();
      if (entry?.spec) addMine(store, parseRobot({ ...toStudioDict(entry.spec), name: `${entry.spec.name} copy` }), entry.twin);
    },
    importFile: async (file) => {
      try {
        addMine(store, parseRobotJson(await file.text()));
      } catch (e) {
        onError((e as Error).message);
      }
    },
    exportPython: () => {
      const spec = active()?.spec;
      if (!spec) return;
      try {
        download(`${spec.name}.json`, `${JSON.stringify(toPythonDict(spec), null, 2)}\n`);
      } catch (e) {
        onError((e as Error).message);
      }
    },
    exportStudio: () => {
      const spec = active()?.spec;
      if (spec) download(`${spec.name}.studio.json`, `${JSON.stringify(toStudioDict(spec), null, 2)}\n`);
    },
    refreshCatalog: async () => {
      const now = await loadCatalog(), { library } = store.state, mine = new Map(mineOf(library).map((r) => [r.id, r])), has = new Set(library.map((e) => e.id));
      // One changed in another tab since stays here as it is shown.
      const fresh = buildEntries(now, mineSaved() ? loadMine().map((r) => mine.get(r.id) ?? r) : [...mine.values()]);
      if (fresh.length !== library.length || fresh.some((e) => !has.has(e.id))) store.set({ library: fresh });
    },
    makeEditable: () => {
      const entry = active();
      const s = session();
      const limb = s && focusLimb(s, store.state.focus);
      if (!entry?.catalogId || s?.id !== entry.catalogId || !limb || s.source !== 'cad' || !limb.chain.joints.length) return onError('Open a CAD robot with movable joints first.');
      const { parts, partOf } = bodyFor(s);
      const part = partOf[s.limbs.indexOf(limb)];
      // An arm listed through several chains is cut at the one that ends on its flange.
      const seat = armFit(entry.catalogId)?.mounts.find((m) => part?.limbs.includes(m.limb));
      const at = seat?.limb ?? s.limbs.indexOf(limb), chainIndex = s.listed?.[at] ?? at;
      const cut = s.limbs[at];
      const limits = cut.index.map((i) => s.torqueLimits[i]);
      const several = part && (part.kind !== 'arm' || parts.filter((p) => p.kind === 'arm').length > 1);
      const name = twinName(entry.title, several ? part.label.toLowerCase() : null, store.state.library.map((e) => e.title));
      const { spec } = restTwin(s.bareChains?.[chainIndex] ?? cut.chain, name, limits, limbQ(cut, s.home));
      addMine(store, s.fitted ? { ...spec, effector: s.fitted } : spec, { catalogId: entry.catalogId, chainIndex, title: entry.title });
    },
    exportMjcf: () => {
      const spec = active()?.spec;
      if (spec) download(`${spec.name}.xml`, `${toMjcf(spec)}\n`, 'application/xml');
    },
  };
}

export { loadMine };
