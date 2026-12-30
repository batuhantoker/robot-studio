/** A stage from a file, as one of the user's own, and one of theirs as a file: to keep, to change in a text editor, or to run from the command line. */
import { over, siteFrom } from '../../../core/site/file/read';
import { fileOf, textOf } from '../../../core/site/file/write';
import type { Site } from '../../../core/site/types';
import { type Catalog, catalog } from '../../library/catalog';
import { persist } from '../../library/edit/actions';
import type { Store } from '../../state/store';
import type { LibraryEntry, StudioState } from '../../state/types';
import { received, sendable } from '../link/sharing';
import { freshSite } from '../storage';
import { known } from './robots';
import { startOf, stemOf, written } from './source';

/** A stage at all its limits is shorter (bytes). */
const MOST = 5e6;

/** Null, and a sentence for each reason, where something is wrong. */
export type Read<T> = { it: T; wrong?: undefined } | { it: null; wrong: string[] };
export const no = (...wrong: string[]): Read<never> => ({ it: null, wrong });

/** The text of a file, handed to what reads it. */
export async function textIn<T>(file: File, read: (text: string) => Read<T> | Promise<Read<T>>): Promise<Read<T>> {
  if (file.size > MOST) return no('It is larger than any stage can be.');
  const text = await file.text().catch(() => null);
  return text === null ? no('The browser can’t read it. Choose it once more.') : read(text);
}

/** The stage that a file of this name has in it. */
export async function stageIn(text: string, name: string, list: Catalog | null): Promise<Read<Site>> {
  const { file: own, wrong } = written(text, name), from = wrong.length ? {} : own.stage ? await startOf(own.stage, async () => list) : own;
  if (wrong.length) return no(...wrong);
  if (!from) return no(from === null ? 'The link that it starts from is incomplete.' : `It starts from “${own.stage}”, another file. In the studio one can start from a ready-made stage or a link.`);
  const file = { ...(own.stage ? over(from, own) : own), name: own.name ?? stemOf(name) }, missing: string[] = [];
  const { site, wrong: more } = siteFrom(known(file, list, missing, list ? 'The list of robots shows those that it has.' : 'The list of robots didn’t load: check your connection, then press Refresh there.'));
  if (more.length || missing.length) return no(...more, ...missing);
  if (site.items.length || site.robots?.length) return { it: site };
  return no(own.products ? 'It has only what a line builds. Click a place of a line on the stage, and open it there.' : 'There is nothing in it that stands on a stage.');
}

/** Reads one from the disk. The robots in it that were built from parts are the user's from then on. */
export const readStage = (store: Store<StudioState>, file: File): Promise<Read<Site>> => textIn(file, async (text) => {
  const its = await stageIn(text, file.name, catalog());
  if (!its.it) return its;
  const { library } = store.state, came = received(its.it, library, catalog());
  if (came.library !== library) {
    persist(came.library);
    store.set({ library: came.library });
  }
  return { it: { ...came.site, id: freshSite().id } };
});

/** "Car plant 2" is saved as car-plant-2.json. */
export const fileNamed = (name: string): string => `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'stage'}.json`;

/** `without` names the robots that aren't in it, as they are only in this browser. */
export function stageFile(site: Site, library: readonly LibraryEntry[]): { name: string; text: string; without: string[] } {
  const { site: out, without } = sendable(site, library, catalog());
  return { name: fileNamed(site.name), text: textOf(fileOf(out)), without };
}
