/** Keys while a stage is being built: undo and redo, delete what is picked, Escape lets go of it. */
import type { Studio } from '../../studio/studio';

export function bindSiteKeys({ store, site }: Studio): void {
  addEventListener('keydown', (e) => {
    const { mode, picked } = store.state;
    if (mode !== 'stage' || (e.target as Element).closest?.('input, textarea, select')) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') e.shiftKey ? site.redo() : site.undo();
    else if ((e.key === 'Delete' || e.key === 'Backspace') && picked.length) site.remove(...picked);
    else if (e.key === 'Escape' && picked.length) store.set({ picked: [] });
    else return;
    e.preventDefault();
  });
}
