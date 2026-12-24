/** The stages the user has built, kept in the browser, and which of them is open. */
import { readSite } from '../../core/site/saved';
import type { Site } from '../../core/site/types';

const KEY = 'robot-studio:sites';
/** Stages from before a change in how they are kept would be read by their number. */
const VERSION = 1;

export const freshSite = (name = 'My stage'): Site => ({ id: Math.random().toString(36).slice(2, 10), name, items: [] });

/** All of them, the one last open first; there is always one. */
export function loadSites(): Site[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { open?: unknown; sites?: unknown } | null;
    const sites = (Array.isArray(raw?.sites) ? raw.sites : []).map(readSite).filter((s) => s !== null);
    const known = sites.filter((s, i) => sites.findIndex((o) => o.id === s.id) === i).sort((a, b) => Number(b.id === raw?.open) - Number(a.id === raw?.open));
    return known.length ? known : [freshSite()];
  } catch {
    return [freshSite()];
  }
}

/** Keep `site` with the others, as the one that is open; false when the browser has no room for it. Another one is only worth keeping with something on it. */
export function saveSite(site: Site): boolean {
  const others = loadSites().filter((s) => s.id !== site.id && s.items.length);
  return write([site, ...others], site.id);
}

export function dropSite(id: string): void {
  const [open, ...rest] = loadSites().filter((s) => s.id !== id);
  write(open ? [open, ...rest] : [], open?.id ?? '');
}

function write(sites: Site[], open: string): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: VERSION, open, sites }));
    return true;
  } catch {
    // Private mode or full storage: the stage stays until the page is closed.
    return false;
  }
}
