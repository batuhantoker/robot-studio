/** Copy and paste of things on the stage, also into another one: they go through a text of our own on the clipboard. */
import { pasted } from '../../../../core/site/edit/copy';
import { FULL } from '../../../../core/site/edit/place';
import { readSite } from '../../../../core/site/saved';
import type { Item } from '../../../../core/site/types';
import type { Studio } from '../../studio/studio';
import { viewCentre } from '../place';
import type { Editing } from './editing';
import { onPlane } from './grasps';
import { typing } from './keys';

const MARK = 'robotics-studio/stage';

export const written = (items: readonly Item[]): string => JSON.stringify({ [MARK]: items });

/** The things in a text, as far as they are known here; none in a text from elsewhere. */
export function understood(text: string): readonly Item[] {
  try {
    const items = (JSON.parse(text) as Record<string, unknown>)[MARK];
    return items ? readSite({ id: 'pasted', name: '', items })?.items ?? [] : [];
  } catch {
    return [];
  }
}

export function bindSiteClipboard(studio: Studio, editing: Editing): void {
  const { store, site, viewport } = studio;
  const mine = (e: ClipboardEvent) => editing.building && !typing(e) && !getSelection()?.toString();
  addEventListener('copy', (e) => {
    const { picked } = store.state, items = store.state.site.items.filter((i) => picked.includes(i.id));
    if (!mine(e) || !items.length) return;
    e.clipboardData?.setData('text/plain', written(items));
    e.preventDefault();
  });
  addEventListener('paste', (e) => {
    const items = mine(e) ? understood(e.clipboardData?.getData('text/plain') ?? '') : [];
    if (!items.length) return;
    e.preventDefault();
    if (store.state.site.items.length + items.length > FULL) return editing.say(`This stage would be too full: it holds ${FULL} things.`);
    const { x, y } = editing.now, middle = viewCentre(studio), here = (x || y) && onPlane(viewport.aim.ray(x, y)), at = here ? { ...middle, ...here } : middle;
    const { site: next, ids } = pasted(site.plant.layout, items, at, editing.robots());
    if (!ids.length) return;
    site.change(next);
    site.pick(...ids);
  });
}
