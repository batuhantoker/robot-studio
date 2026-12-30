/** A stage that isn't shown, at the moment its robots begin: in the middle of its work, as a ready-made one opens in the app. */
import { BARE } from '../../../core/site/robots/fields';
import { Plant } from '../../../core/site/run/plant';
import type { Wears } from '../../../core/site/surface/tools';
import type { Settings, Site } from '../../../core/site/types';
import type { Catalog } from '../../library/catalog';
import { buildEntries } from '../../library/entries';
import { sessionFromEntry } from '../../robots/load/from-entry';
import type { RobotSession } from '../../robots/session';
import { equipped } from '../../robots/tools/fitted';
import { stageNames } from '../../stage/names';
import type { LibraryEntry } from '../../state/types';
import { type Received, received } from '../link/sharing';
import { bodyOf } from '../robots';
import { BEHIND } from '../start';
import { wearsBy } from '../work/wears';
import { type Member, crewOn } from './crew';

/** The robots there are: those of the library, and the user's own that a stage has on it. */
export interface Shelf extends Catalog {
  own?: readonly LibraryEntry[];
}

export interface Opened {
  plant: Plant;
  crew: Member[];
  /** What the robots are called, by their places. */
  names: ReadonlyMap<string, string>;
  dispose(): void;
}

/** The stage as this library has its robots, without places that nobody stands at. */
export function manned(site: Site, shelf: Shelf | null): Received {
  const came = received(site, [...buildEntries(shelf, []), ...(shelf?.own ?? [])], shelf), there = new Set(came.library.map((e) => e.id));
  return { ...came, site: { ...came.site, robots: (came.site.robots ?? []).filter(({ entry }) => entry && there.has(entry)) } };
}

/** An arm of the library wears what the stage says, whatever this browser has given it; one of the studio's own comes with its tool. */
const told = (entry?: LibraryEntry, set?: Settings): Settings | undefined => (entry?.catalogId ? { tool: BARE, ...set } : set);

/** One after the other: two robots that load at once may not fit into the memory. */
export async function loaded({ site: { robots = [] }, library }: Received, catalog: Catalog | null): Promise<Map<string, RobotSession>> {
  const all = new Map<string, RobotSession>();
  for (const { key, entry, set } of robots) {
    const its = library.find((e) => e.id === entry)!;
    all.set(key, await sessionFromEntry(equipped(its, told(its, set)), catalog));
  }
  return all;
}

/** What its robots do to parts that stand still, by their places. */
export const wornIn = ({ site: { robots = [] }, library }: Received) => (key: string): Wears | null => {
  const { entry, set } = robots.find((r) => r.key === key) ?? {}, its = library.find((e) => e.id === entry);
  return wearsBy(its, told(its, set));
};

export interface Opening {
  /** Another one gives the stage other luck. */
  seed?: number;
  /** So much of its work is behind it (s); a link begins with empty belts. */
  behind?: number;
  /** Robots that have loaded already, by their places: whoever has them disposes of them. */
  there?: ReadonlyMap<string, RobotSession>;
  /** The robots that are tried out: those that never meet one of them are only stood in for. */
  only?: readonly string[];
  /** Hears of every second of what is behind it. */
  each?(): void;
}

export async function opened(sent: Site, shelf: Shelf | null, { seed, behind = BEHIND, there, only, each }: Opening = {}): Promise<Opened> {
  const came = manned(sent, shelf), { robots = [] } = came.site, plant = new Plant(came.site, seed);
  plant.robots = robots.map(({ key, at }) => bodyOf(key, null, at));
  plant.team.wears = wornIn(came);
  plant.team.standsIn(() => { for (let t = 0; t < behind; t++, each?.()) plant.advance(1); });
  if (behind) plant.team.findsWork();
  const sessions = there ?? await loaded(came, shelf);
  return {
    plant, crew: crewOn(plant, sessions, only), names: stageNames(robots.map(({ key, entry }) => ({ key, entryId: entry! })), came.library),
    dispose: () => { if (!there) sessions.forEach((s) => s.dispose()); },
  };
}
