/** Session for an entry of the library, whichever sort of robot it is. */
import type { EffectorKind } from '../../../core/robot/schema/types';
import type { Catalog } from '../../library/catalog';
import type { LibraryEntry } from '../../state/types';
import type { RobotSession } from '../session';
import { sessionFromBuild } from './from-build';
import { sessionFromCatalog } from './from-catalog';
import { sessionFromSpec } from './from-spec';
import { sessionFromTwin } from './from-twin';

/** Without a `tool`, not even null for none, an arm of the library wears what it was last given. */
export async function sessionFromEntry(entry: LibraryEntry, catalog: Catalog | null, onStatus: (text: string) => void = () => {}, tool?: EffectorKind | null): Promise<RobotSession> {
  const twinSource = entry.twin && catalog?.robots.find((r) => r.id === entry.twin!.catalogId);
  if (entry.spec && entry.twin && twinSource) {
    onStatus(`Binding ${twinSource.title} CAD`);
    return sessionFromTwin(entry.id, entry.spec, entry.twin, twinSource);
  }
  if (entry.spec) return sessionFromSpec(entry.id, entry.title, entry.spec);
  if (entry.build) return sessionFromBuild(entry.id, entry.title, entry.build, catalog, (d, t) => onStatus(`Loading ${entry.title} · ${d}/${t} files`));
  const robot = catalog?.robots.find((r) => r.id === entry.catalogId);
  if (!robot) throw new Error(`robot ${entry.catalogId} is not in the catalog`);
  onStatus(`Loading ${robot.title} · ${robot.files.length} files`);
  return sessionFromCatalog(robot, (d, t) => onStatus(`Loading ${robot.title} · ${d}/${t} files`), tool);
}
