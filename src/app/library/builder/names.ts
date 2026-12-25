/** What a robot built from parts is called: after its parts, until it is given a name. */
import type { RobotBuild } from '../../../core/build/recipe';
import type { LibraryEntry } from '../../state/types';
import type { Catalog } from '../catalog';
import { buildTitle } from '../entries';

/** "Husky + UR5e", or "Husky + UR5e 2" where that is taken. */
export function partsName(build: RobotBuild, catalog: Catalog | null, taken: string[]): string {
  const name = buildTitle(build, catalog);
  for (let i = 1; ; i++) {
    const free = i > 1 ? `${name} ${i}` : name;
    if (!taken.includes(free)) return free;
  }
}

/** The name a user gave it, or null while it goes by its parts. */
export function givenName(title: string, build: RobotBuild, catalog: Catalog | null): string | null {
  const name = buildTitle(build, catalog);
  return title === name || (title.startsWith(`${name} `) && /^\d+$/.test(title.slice(name.length + 1))) ? null : title;
}

/** What the user's other robots are called. */
export const namesBeside = (library: LibraryEntry[], id: string | null): string[] => library.filter((e) => e.group === 'mine' && e.id !== id).map((e) => e.title);
