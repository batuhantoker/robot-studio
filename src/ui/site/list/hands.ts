/** The pointer on the list: a click selects, with Shift it adds or takes away, a double one on a name types over it, and what is pointed at is outlined on the stage. */
import { called } from '../../../core/site/edit/change';
import type { Desk } from '../desk';
import { typeOver } from './rename';

/** Two clicks so close together, in time (ms) and place (px), are a double one. */
const SOON = 450, NEAR = 6;

const rowAt = (e: Event): HTMLElement | null => (e.target instanceof Element ? e.target.closest<HTMLElement>('.site-item') : null);

export function bindHands(list: HTMLElement, desk: Desk, choose: (id: string) => void): void {
  const { store, site } = desk, { plant } = site;
  let pointed: string | null = null, first: MouseEvent | null = null;

  const point = (id: string | null) => {
    if (id !== pointed) desk.point(id);
    pointed = id;
  };
  list.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && point(rowAt(e)?.dataset.id ?? null));
  list.addEventListener('pointerleave', () => point(null));

  const rename = (row: HTMLElement) => {
    const name = row.querySelector('b'), item = plant.layout.items.get(row.dataset.id ?? '')?.item;
    if (!name || !item) return;
    typeOver(name, called({ ...item, name: undefined }), (to) => plant.layout.items.has(item.id) && site.edit(item.id, { name: to }));
    row.scrollIntoView({ block: 'nearest' });
  };
  list.addEventListener('click', (e) => {
    const row = rowAt(e), id = row?.dataset.id, { picked } = store.state;
    if (!row || !id || e.target instanceof HTMLInputElement) return;
    first = e;
    if (e.shiftKey) site.pick(...(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]));
    else if (e.detail < 2) choose(id);
    // After the pointer the next key is for the stage.
    if (e.detail) row.blur();
  });
  list.addEventListener('dblclick', (e) => {
    const row = rowAt(e);
    if (row && !e.shiftKey && e.target instanceof Element && e.target.closest('b')) rename(row);
  });

  // With the first click the settings may open right under the pointer: the second of a double one still means the row.
  for (const type of ['pointerdown', 'mousedown', 'click'] as const) addEventListener(type, (e) => {
    if (!first || e.timeStamp - first.timeStamp > SOON || Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) > NEAR || (e.target instanceof Node && list.contains(e.target))) return;
    e.preventDefault();
    e.stopPropagation();
    const row = rowAt(first), onName = first.target instanceof Element && first.target.closest('b');
    if (type === 'click' && row && onName) rename(row);
  }, { capture: true });
}
