/** The stages the user has built, kept in the browser, and which of them is open. */
import { readSite } from '../../core/site/saved';
import type { Site } from '../../core/site/types';

const KEY = 'robot-studio:sites';
/** What nobody can read is moved here before anything is written in its place. */
const ASIDE = `${KEY}-damaged`;
/** Stages from before a change in how they are kept would be read by their number. */
const VERSION = 1;

/** As the browser has it. Stages that can't be read here are among them, and stay as they are. */
interface Kept {
  open?: unknown;
  sites: readonly unknown[];
  /** What is there instead, when nobody can read it. */
  broken?: string;
}

/** What the browser had no room for: it is there until the page is closed. */
const waiting = new Map<string, Site>();

export const freshSite = (name = 'My stage'): Site => ({ id: Math.random().toString(36).slice(2, 10), name, items: [] });

const idOf = (raw: unknown): unknown => (raw && typeof raw === 'object' && 'id' in raw ? raw.id : undefined);
const isEmpty = (raw: unknown): boolean => !!raw && typeof raw === 'object' && 'items' in raw && Array.isArray(raw.items) && !raw.items.length;

function kept(): Kept {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    const raw = JSON.parse(text ?? '{"sites":[]}') as Partial<Kept> | null;
    if (Array.isArray(raw?.sites)) return { open: raw.open, sites: raw.sites };
  } catch {
    // Damaged, or a browser that keeps nothing for this page.
  }
  return { sites: [], broken: text ?? '' };
}

/** False when the browser has no room, and then nothing has changed. */
function write({ open, sites, broken }: Kept): boolean {
  try {
    const before = broken && (localStorage.getItem(ASIDE) ?? '');
    if (broken && !before?.endsWith(broken)) localStorage.setItem(ASIDE, before ? `${before}\n${broken}` : broken);
    localStorage.setItem(KEY, JSON.stringify({ v: VERSION, open, sites }));
    return true;
  } catch {
    return false;
  }
}

/** All of them, the one last open first; there is always one. */
export function loadSites(): Site[] {
  const { open, sites } = kept(), all = [...waiting.values(), ...sites.map(readSite)].filter((s) => s !== null);
  const known = all.filter((s, i) => all.findIndex((o) => o.id === s.id) === i).sort((a, b) => Number(b.id === open) - Number(a.id === open));
  return known.length ? known : [freshSite()];
}

/** Whether a stage is only there until the page is closed. */
export const isWaiting = (id: string): boolean => waiting.has(id);

/** Keep `site` with the others, as the one that is open; false when the browser has no room for it. Another one is only worth keeping with something on it. */
export function saveSite(site: Site): boolean {
  const now = kept(), others = [...waiting.values()].filter((s) => s.id !== site.id && s.items.length);
  const put = (first: readonly Site[]) => write({ ...now, open: site.id, sites: [...first, ...now.sites.filter((s) => !isEmpty(s) && first.every((f) => f.id !== idOf(s)))] });
  waiting.set(site.id, site);
  // Whatever waits may fit by now. If not, this one alone still may.
  if (others.length && put([site, ...others])) waiting.clear();
  else if (put([site])) waiting.delete(site.id);
  return !waiting.has(site.id);
}

/** Keep another one under the stage `under`, without opening it; false when there is no room, and then it isn't kept. */
export function addSite(site: Site, under: string): boolean {
  const now = kept(), at = now.sites.findIndex((s) => idOf(s) === under) + 1;
  return write({ ...now, sites: [...now.sites.slice(0, at), site, ...now.sites.slice(at)] });
}

/** Take one out. Gives back how to put it back where it was. */
export function dropSite(id: string): () => void {
  const was = kept(), at = was.sites.findIndex((s) => idOf(s) === id), gone = waiting.get(id) ?? was.sites[at];
  waiting.delete(id);
  if (at >= 0) write({ ...was, sites: was.sites.filter((_, i) => i !== at) });
  return () => {
    const now = kept(), site = readSite(gone);
    if (!site || now.sites.some((s) => idOf(s) === id)) return;
    if (!write({ ...now, sites: [...now.sites.slice(0, Math.max(at, 0)), gone, ...now.sites.slice(Math.max(at, 0))] })) waiting.set(id, site);
  };
}

/** Another tab of the browser has changed them. */
export const onSitesElsewhere = (fn: () => void): void => addEventListener('storage', (e) => (e.key === KEY || e.key === null) && fn());
