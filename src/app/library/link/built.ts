/** Built robots in the address: opened from it, and written to it. */
import { changed } from '../../../core/build/choices';
import { buildQuery, readBuildQuery, recipeText } from '../../../core/build/link';
import { armPart, basePart } from '../../../core/build/parts/table';
import type { RobotBuild } from '../../../core/build/recipe';
import type { LibraryEntry } from '../../state/types';
import { givenName, namesBeside, partsName } from '../builder/names';
import type { Catalog } from '../catalog';
import { newRobotId, partsEntry } from '../entries';

/** What the address says of this robot. */
export const linkParams = (entry: LibraryEntry & { build: RobotBuild }, catalog: Catalog | null): [string, string][] =>
  Object.entries(buildQuery(entry.build, givenName(entry.title, entry.build, catalog))).filter((p): p is [string, string] => p[1] !== null);

const inCatalog = (id: string, catalog: Catalog) => catalog.robots.some((r) => r.id === id);

const NO_LIST = 'This link can’t be opened now: the list of robots didn’t load.';

// The published site leaves out the robots whose license keeps them local.
function robotIssue(id: string, catalog: Catalog | null): string | null {
  const fetched = /^(?:cad|prosthesis):(.+)/.exec(id)?.[1];
  if (!fetched) return null;
  if (!catalog) return NO_LIST;
  return inCatalog(fetched, catalog) ? null : 'This link is for a robot that isn’t in the library.';
}

/** Why the robot of this address can't be opened, or null when it can or when it asks for none. */
export function linkIssue(q: URLSearchParams, catalog: Catalog | null): string | null {
  if (!q.has('build')) return robotIssue(q.get('robot') ?? '', catalog);
  const asked = readBuildQuery(q)?.build;
  if (!asked) return 'This link is incomplete, so there is no robot to open.';
  if (!catalog) return NO_LIST;
  if (!basePart(asked.base) || !inCatalog(asked.base, catalog)) return 'This link needs a base that isn’t in the library.';
  return armPart(asked.arm) && inCatalog(asked.arm, catalog) ? null : 'This link needs an arm that isn’t in the library.';
}

/** The user's robot, for what the link says it is for; one that says nothing changes nothing. */
const takenUp = (own: LibraryEntry, purpose: RobotBuild['purpose']): LibraryEntry =>
  (!purpose || purpose === own.build!.purpose ? own : { ...own, build: { ...own.build!, purpose } });

/**
 * The robot of this address: the user's own where they have the same one, else a new one on top of the library.
 * `last` is the one this page showed, for a user with two alike. Null when there is none to open.
 */
export function openLinked(library: LibraryEntry[], q: URLSearchParams, catalog: Catalog | null, last?: string): { library: LibraryEntry[]; id: string } | null {
  const asked = linkIssue(q, catalog) ? null : readBuildQuery(q);
  if (!asked) return null;
  const build = changed(asked.build, {}), text = recipeText(build);
  const same = library.filter((e) => e.build && recipeText(e.build) === text);
  const own = same.find((e) => e.id === last) ?? same.find((e) => givenName(e.title, e.build!, catalog) === asked.name) ?? same[0];
  if (own) {
    const now = takenUp(own, build.purpose);
    return { library: now === own ? library : library.map((e) => (e === own ? now : e)), id: own.id };
  }
  const entry = partsEntry({ id: newRobotId(), title: asked.name ?? partsName(build, catalog, namesBeside(library, null)), build }, catalog);
  return { library: [entry, ...library], id: entry.id };
}
