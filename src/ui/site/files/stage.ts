/** The user's stages as files. */
import { readStage, stageFile } from '../../../app/site/file/stage';
import { dropSite, loadSites } from '../../../app/site/storage';
import type { Site } from '../../../core/site/types';
import { download } from '../../dom/download';
import type { Desk } from '../desk';
import { freeName, startStage } from '../stages/open';
import { type Opener, opener } from './opener';

/** `opened` hears of one that is on the stage now. */
export function stageOpener(desk: Desk, opened: () => void): Opener {
  /** What came of the last file of each name, as it was kept then. */
  const last = new Map<string, { id: string; kept: string }>();
  const kept = (id: string) => JSON.stringify(loadSites().find((s) => s.id === id));
  return opener('Open a file', 'A stage that was saved as a file, or written by hand', async (file) => {
    const { it, wrong } = await readStage(desk.store, file);
    if (!it) return wrong;
    // One that was opened from this file and not touched since makes room for it.
    const was = last.get(file.name), isOld = was && kept(was.id) === was.kept, { site } = desk.store.state;
    startStage(desk, { ...it, name: isOld ? it.name : freeName(it.name, site) });
    if (isOld) dropSite(was.id);
    const { id } = desk.store.state.site;
    last.set(file.name, { id, kept: kept(id) });
    opened();
    desk.note(`Opened from ${file.name}. It is one of your stages now.`);
    return [];
  });
}

export function saveStage({ store, note }: Desk, site: Site): void {
  const { name, text, without } = stageFile(site, store.state.library);
  download(name, text);
  if (without.length) note(`${name} is without ${new Intl.ListFormat('en-GB').format(without)}, which ${without.length > 1 ? 'are' : 'is'} only in this browser.`);
}
