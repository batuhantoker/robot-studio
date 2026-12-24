/** Starting state: library from presets, fetched CAD and saved robots; the URL can pick the robot, or bring one built from parts. */
import { buildEntries } from '../library/entries';
import { openLinked } from '../library/linked';
import { loadMine } from '../library/storage';
import { persist } from '../controller/studio/library-actions';
import type { Catalog } from '../robots/catalog';
import { ORIGIN } from '../scene/frame';
import { resumed } from '../scene/parked';
import { MAIN_KEY, restoreScene } from '../scene/storage';
import { loadSites } from '../site/storage';
import type { StudioState } from '../state/types';
import { loadSurroundings } from '../../scene/stage/surroundings';

export function initialState(catalog: Catalog | null): StudioState {
  const known = buildEntries(catalog, loadMine()), q = new URLSearchParams(location.search);
  const linked = q.has('build') ? openLinked(known, q, catalog, history.state?.entry) : null, library = linked?.library ?? known;
  if (library !== known) persist(library);
  const wanted = linked?.id ?? q.get('robot');
  // A link naming a robot opens it alone; otherwise a saved stage of several robots comes back.
  const saved = wanted ? null : restoreScene(library);
  const savedActive = saved && library.find((e) => e.id === saved.robots.find((r) => r.key === saved.activeKey)!.entryId);
  const active = savedActive || (library.find((e) => e.id === wanted || e.id.endsWith(`:${wanted}`)) ?? library.find((e) => e.id === 'preset:puma560') ?? library[0]);
  return {
    library,
    activeId: active.id,
    fieldsOf: saved?.own?.q.length ? active.id : null,
    ...resumed(saved?.own ?? null, 'pose'),
    draft: active.spec ?? null,
    draftError: null,
    loading: null,
    sessionVersion: 0,
    reach: null,
    tab: 'live',
    cut: 'solid',
    look: 'studio',
    explode: 0,
    isolate: null,
    section: { axis: 'y', offset: 0 },
    overlays: { frames: false, com: false, ellipsoid: false, trail: true, workspace: false, labels: true },
    playing: false,
    pendulum: null,
    time: 0,
    rendering: false,
    surroundings: loadSurroundings(),
    site: loadSites()[0],
    picked: null,
    sitePace: 1,
    touring: false,
    contact: null,
    stopped: null,
    touching: null,
    unchecked: false,
    scene: saved?.robots ?? [{ key: MAIN_KEY, entryId: active.id, base: { ...ORIGIN }, parked: null }],
    activeKey: saved?.activeKey ?? MAIN_KEY,
  };
}
