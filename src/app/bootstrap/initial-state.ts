/** Starting state: library from presets, fetched CAD and saved robots; the URL can pick the robot, or bring one built from parts. */
import { buildEntries } from '../library/entries';
import { openLinked } from '../library/linked';
import { loadMine } from '../library/storage';
import { arriving } from '../controller/site/robots';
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
  // The stage the user built comes back with its robots; one named by a link takes the first one's place.
  const site = loadSites()[0], surroundings = loadSurroundings(), built = surroundings.environment === 'built';
  const came = saved?.robots ?? (built && !wanted ? arriving(site.robots ?? [], library) : []), lead = came.find((r) => r.key === saved?.activeKey) ?? came[0];
  const active = library.find((e) => e.id === lead?.entryId) || (library.find((e) => e.id === wanted || e.id.endsWith(`:${wanted}`)) ?? library.find((e) => e.id === 'preset:puma560') ?? library[0]);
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
    surroundings,
    site,
    picked: [],
    sitePace: 1,
    touring: false,
    contact: null,
    stopped: null,
    touching: null,
    unchecked: false,
    scene: came.length ? came : [{ key: MAIN_KEY, entryId: active.id, base: { ...((built && site.robots?.[0]?.at) || ORIGIN) }, parked: null }],
    activeKey: lead?.key ?? MAIN_KEY,
  };
}
