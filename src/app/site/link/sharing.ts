/** The robots of a stage that goes out as a link, or comes in: by their id in the library, those built from parts by the code of `?build=`. */
import { isEffectorKind } from '../../../core/robot/effectors/kinds';
import type { EffectorKind } from '../../../core/robot/schema/types';
import type { Site } from '../../../core/site/types';
import type { Catalog } from '../../library/catalog';
import { linkParams, openLinked } from '../../library/link/built';
import { fittedTool } from '../../robots/tools/fitted';
import type { LibraryEntry } from '../../state/types';
import { MARK, packed } from './text';

/** The name comes last, as it may have anything in it. */
const BUILT = /^build=([\w.-]+)(?:&for=(\w+))?(?:&name=(.+))?$/s;
/** Between a robot and the tool it wears, which a stage itself doesn't know. */
const TOOL = '&tool=';

/** Ready to leave this browser. `without` names the robots that can't, as they are nowhere else; their places stay for others. */
export function sendable(site: Site, library: readonly LibraryEntry[], catalog: Catalog | null): { site: Site; without: string[] } {
  const without: string[] = [];
  const robots = site.robots?.map((r) => {
    const entry = library.find((e) => e.id === r.entry), tool = entry?.catalogId && fittedTool(entry.catalogId);
    // Not encoded: a long name in another script would no longer fit into what is read back.
    if (entry?.build) return { ...r, entry: linkParams({ ...entry, build: entry.build }, catalog).map((p) => p.join('=')).join('&') };
    if (entry?.group !== 'mine') return tool ? { ...r, entry: `${r.entry}${TOOL}${tool}` } : r;
    without.push(entry.title);
    return { key: r.key, at: r.at };
  });
  return { site: robots ? { ...site, robots } : site, without };
}

/** The address that opens the stage. */
export async function linkTo(site: Site, library: readonly LibraryEntry[], catalog: Catalog | null): Promise<{ link: string; without: string[] }> {
  const { site: out, without } = sendable(site, library, catalog);
  return { link: `${location.origin}${location.pathname}${MARK}${await packed(out)}`, without };
}

export interface Received {
  site: Site;
  /** With the robots built from parts, unless the user had the same. */
  library: LibraryEntry[];
  /** What its arms wear, by their id in the catalogue. */
  tools: Map<string, EffectorKind>;
  /** How many of its robots aren't in the library. */
  missing: number;
}

/** A stage as this library has its robots. */
export function received(site: Site, library: LibraryEntry[], catalog: Catalog | null): Received {
  const tools: Received['tools'] = new Map();
  let missing = 0;
  const robots = site.robots?.map((r) => {
    if (!r.entry) return r;
    const [, build, purpose = '', name = ''] = BUILT.exec(r.entry) ?? [], linked = build ? openLinked(library, new URLSearchParams({ build, for: purpose, name }), catalog) : null;
    library = linked?.library ?? library;
    const [id, tool] = linked ? [linked.id] : r.entry.split(TOOL), there = library.find((e) => e.id === id);
    if (!there) missing++;
    if (there?.catalogId && isEffectorKind(tool)) tools.set(there.catalogId, tool);
    return { ...r, entry: id };
  });
  return { site: robots ? { ...site, robots } : site, library, tools, missing };
}
