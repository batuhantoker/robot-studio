/** The keyboard on the list: up and down walk it and select, with Shift they add, Enter goes to the stage, and Esc there comes back. */
import type { Desk } from '../desk';

interface Walked {
  /** The rows that can be seen, from top to bottom. */
  all(): HTMLElement[];
  choose(id: string): void;
  stopAt(row: HTMLElement): void;
}

export function bindKeys(list: HTMLElement, desk: Desk, { all, choose, stopAt }: Walked): void {
  const { store, site, stage } = desk;
  let left: HTMLElement | null = null;

  list.addEventListener('focusin', (e) => e.target instanceof HTMLElement && e.target.matches('.site-item') && stopAt(e.target));
  // As early as this, or the stage would have taken Enter for what comes next in a line.
  addEventListener('keydown', (e) => {
    if (!(e.target instanceof HTMLElement) || !e.target.matches('.site-item') || !list.contains(e.target)) return;
    const rows = all(), at = rows.indexOf(e.target), to = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: rows.length - 1 }[e.key];
    if (e.key === 'Enter' && stage) {
      left = e.target;
      stage.focus();
    } else if (to !== undefined) {
      const row = rows[to], id = row?.dataset.id;
      row?.focus();
      if (id && e.shiftKey) site.pick(...store.state.picked.filter((p) => p !== id), id);
      else if (id) choose(id);
    } else if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });

  stage?.addEventListener('blur', () => (left = null));
  stage?.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !left?.isConnected) return;
    e.preventDefault();
    e.stopPropagation();
    left.focus();
  });
}
