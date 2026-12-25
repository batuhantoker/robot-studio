/** Starting state: library from presets, fetched CAD and saved robots; the URL can pick the robot, or bring one built from parts. */
import { loadSurroundings } from '../../scene/stage/surroundings';
import type { Catalog } from '../library/catalog';
import { persist } from '../library/edit/actions';
import { buildEntries } from '../library/entries';
import { openLinked } from '../library/link/built';
import { loadMine } from '../library/storage';
import type { Arrival } from '../site/link/arrival';
import { arriving } from '../site/robots';
import { loadSites } from '../site/storage';
import { ORIGIN } from '../stage/frame';
import { resumed } from '../stage/others/parked';
import { MAIN_KEY, restoreScene } from '../stage/storage';
import type { StudioState } from '../state/types';

/** `sent` is the stage that came with the address, if one did. */
export function initialState(catalog: Catalog | null, sent: Pick<Arrival, 'site' | 'library'> | null = null): StudioState {
  const known = sent?.library ?? buildEntries(catalog, loadMine()), q = new URLSearchParams(location.search);
  const linked = q.has('build') ? openLinked(known, q, catalog, history.state?.entry) : null, library = linked?.library ?? known;
  if (library !== known) persist(library);
  const wanted = linked?.id ?? q.get('robot');
  // A link naming a robot opens it alone; otherwise a saved stage of several robots comes back.
  // A stage that came has robots of its own. The saved ones are read all the same, or they would come back later.
  const last = wanted && !sent ? null : restoreScene(library), saved = sent ? null : last;
  // The stage the user built comes back with its robots; one named by a link takes the first one's place.
  const site = sent?.site ?? loadSites()[0], surroundings = loadSurroundings(), built = !!sent || surroundings.environment === 'built';
  const came = saved?.robots ?? (built && !wanted ? arriving(site.robots ?? [], library) : []), lead = came.find((r) => r.key === saved?.activeKey) ?? came[0];
  const place = built ? site.robots?.[0] : undefined;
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
    // After a reload that is the one that stood there, and it has its job again.
    scene: came.length ? came : [{ key: MAIN_KEY, entryId: active.id, base: { ...(place?.at ?? ORIGIN) }, ...(place?.set && place.entry === active.id && { set: place.set }), parked: null }],
    activeKey: lead?.key ?? MAIN_KEY,
  };
}
