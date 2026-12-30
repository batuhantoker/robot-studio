/** Copy and paste of things on the stage, also into another one: they go through a text of our own on the clipboard. */
import { pasted } from '../../../core/site/edit/copy';
import { withOwns } from '../../../core/site/edit/lines/built';
import { FULL } from '../../../core/site/edit/place';
import type { Owns } from '../../../core/site/products/own/data';
import { readSite } from '../../../core/site/saved';
import type { Item, Site } from '../../../core/site/types';
import type { Studio } from '../../studio/studio';
import { viewCentre } from '../place';
import type { Editing } from './editing';
import { onPlane } from './grasps';
import { typing } from './keys';

const MARK = 'robotics-studio/stage';

/** With what their lines build, where that is only known on this stage. */
export const written = (items: readonly Item[], owns: Owns = {}): string => {
  const products = Object.fromEntries(Object.entries(owns).filter(([id]) => items.some((i) => i.set.product === id)));
  return JSON.stringify({ [MARK]: items, ...(Object.keys(products).length && { products }) });
};

/** The things in a text, as far as they are known here; none in a text from elsewhere. */
export function understood(text: string): Pick<Site, 'items' | 'products'> {
  try {
    const { [MARK]: items, products } = JSON.parse(text) as Record<string, unknown>;
    return (items ? readSite({ id: 'pasted', name: '', items, products }) : null) ?? { items: [] };
  } catch {
    return { items: [] };
  }
}

export function bindSiteClipboard(studio: Studio, editing: Editing): void {
  const { store, site, viewport } = studio;
  const mine = (e: ClipboardEvent) => editing.building && !typing(e) && !getSelection()?.toString();
  addEventListener('copy', (e) => {
    const { picked } = store.state, items = store.state.site.items.filter((i) => picked.includes(i.id));
    if (!mine(e) || !items.length) return;
    e.clipboardData?.setData('text/plain', written(items, store.state.site.products));
    e.preventDefault();
  });
  addEventListener('paste', (e) => {
    const { items, products }: Pick<Site, 'items' | 'products'> = mine(e) ? understood(e.clipboardData?.getData('text/plain') ?? '') : { items: [] };
    if (!items.length) return;
    e.preventDefault();
    if (store.state.site.items.length + items.length > FULL) return editing.say(`This stage would be too full: it holds ${FULL} things.`);
    const { x, y } = editing.now, middle = viewCentre(studio), here = (x || y) && onPlane(viewport.aim.ray(x, y)), at = here ? { ...middle, ...here } : middle;
    const { site: next, ids } = pasted(site.plant.layout, items, at, editing.robots());
    if (!ids.length) return;
    site.change(withOwns(next, { ...next.products, ...products }));
    site.pick(...ids);
  });
}
