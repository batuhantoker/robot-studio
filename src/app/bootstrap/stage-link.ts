/** A stage that comes with the address: taken out of it, kept as one of the user's own, and shown. */
import type { Site } from '../../core/site/types';
import type { Desk } from '../../ui/site/desk';
import { persist } from '../controller/studio/library-actions';
import { buildEntries } from '../library/entries';
import { loadMine } from '../library/storage';
import type { Catalog } from '../robots/catalog';
import { MARK, unpacked } from '../site/link';
import { type Received, received } from '../site/sharing';
import { freshSite, loadSites, saveSite } from '../site/storage';

export interface Arrival extends Received {
  /** Whether the browser had room for it. */
  kept: boolean;
}

/** The packed stage in this page's address, which no longer has it from then on; null when there is none. */
export function takeStage(): string | null {
  // A link pasted into an open page changes only what comes after #, which loads nothing by itself.
  addEventListener('hashchange', () => location.hash.startsWith(MARK) && location.reload());
  if (!location.hash.startsWith(MARK)) return null;
  const [text] = /^[\w-]*/.exec(location.hash.slice(MARK.length)) ?? [''];
  history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  return text;
}

const content = ({ name, items, robots }: Site): string => JSON.stringify([name, items, robots]);

/** Makes the stage one of the user's, and the open one. Theirs stay as they are, and the very same one isn't kept twice. Null when the link is damaged. */
export async function openStage(text: string, catalog: Catalog | null): Promise<Arrival | null> {
  const sent = await unpacked(text);
  if (!sent?.items.length) return null;
  const known = buildEntries(catalog, loadMine()), came = received(sent, known, catalog);
  if (came.library !== known) persist(came.library);
  const site = loadSites().find((s) => content(s) === content(came.site)) ?? { ...came.site, id: freshSite().id };
  return { ...came, site, kept: saveSite(site) };
}

/** Once its robot stands there: all of the stage in view, and a line about it. */
export function showArrival(came: Arrival | null, desk: Desk): void {
  if (!came) return desk.note('This link is incomplete, so there is no stage to open.');
  const { missing, kept } = came, gone = missing > 1 ? ` ${missing} of its robots aren’t in the library.` : missing ? ' One of its robots isn’t in the library.' : '';
  desk.show();
  if (kept) desk.note(`Opened from a link. It is now one of your stages.${gone}`);
  else desk.note(`This browser has no room left to save stages, so this one is gone when you close the page.${gone}`, { label: 'Copy a link', run: () => void desk.share('Copied.') });
}
