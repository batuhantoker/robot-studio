/** Deleting stages, with a few seconds to take it back. */
import { dropSite, freshSite } from '../../../app/site/storage';
import type { Site } from '../../../core/site/types';
import type { Desk } from '../desk';

/** So long the note about it stays (ms): what is deleted within it comes back together. */
const SOON = 9000;

interface Gone {
  site: Site;
  back(): void;
  /** What was opened in its place, when it was the open one. */
  instead?: string;
}

/** `left` are the stages there are, `open` opens one, and `changed` hears that there are others now. */
export function deleting({ store, note }: Pick<Desk, 'store' | 'note'>, left: () => Site[], open: (site: Site) => void, changed: () => void): { drop(site: Site): void; undo(): void } {
  let gone: Gone[] = [], last = -Infinity;

  const undo = () => {
    const all = gone, opened = all.filter((g) => g.instead);
    if (!all.length) return;
    gone = [];
    for (const { back } of [...all].reverse()) back();
    // The one that was open is again, unless the user has gone on to another since.
    if (opened.length && opened.at(-1)!.instead === store.state.site.id) open(opened[0].site);
    changed();
    note('');
  };
  return {
    undo,
    drop(site) {
      const at = left().findIndex((s) => s.id === site.id), back = dropSite(site.id), rest = left().filter((s) => s.id !== site.id);
      const next = store.state.site.id === site.id ? rest[Math.min(at, rest.length - 1)] ?? freshSite() : undefined;
      if (performance.now() - last > SOON) gone = [];
      last = performance.now();
      gone.push({ site, back, instead: next?.id });
      if (next) open(next);
      changed();
      note(gone.length > 1 ? `${gone.length} stages are deleted.` : `${site.name} is deleted.`, { label: 'Undo', run: undo });
    },
  };
}
