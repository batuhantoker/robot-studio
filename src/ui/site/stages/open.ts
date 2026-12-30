/** Opening one of the user's stages, a new one, or a copy of a ready-made one, in the place of the one that is there. */
import { dropSite, freshSite, loadSites } from '../../../app/site/storage';
import { READY, isUntouched, siteOf } from '../../../core/site/ready/all';
import type { Site } from '../../../core/site/types';
import type { Ready } from '../add/ready';
import type { Desk } from '../desk';
import { goneText, isNamed, nextName } from './names';
import { planOf } from './plan';

/** Theirs that have something on them. The open one is as it stands here, whatever another tab has made of it. */
export function yours(open: Site): Site[] {
  const all = loadSites().map((s) => (s.id === open.id ? open : s));
  return (all.includes(open) ? all : [open, ...all]).filter((s) => s.items.length);
}

/** One they only had a look at isn't kept: it is among the ready-made ones. */
const justLooked = (s: Site): boolean => READY.some((r) => isNamed(s.name, r.name)) && isUntouched(s);

function change({ store, site, see }: Desk, open: () => void, look = see): void {
  const was = store.state.site;
  // Its things may have the same ids as those that are picked here.
  site.pick();
  open();
  if (was.id !== store.state.site.id && justLooked(was)) dropSite(was.id);
  // Wherever the camera was on the last one.
  look();
}

export function openStage(desk: Desk, next: Site): void {
  let gone = '';
  change(desk, () => (gone = goneText(desk.site.open(next))));
  if (gone) desk.note(gone);
}

/** One that is written down, with its robots at work from the start. */
export const startStage = (desk: Desk, next: Site): void => change(desk, () => desk.start(next), () => desk.seeWork());

/** The name, or with a number behind it when another one has it. */
export function freeName(name: string, open: Site): string {
  const taken = yours(open).filter((s) => !justLooked(s)).map((s) => s.name);
  return taken.includes(name) ? nextName(name, taken) : name;
}

export const readyStages = (desk: Desk): Ready[] => READY.map((r) => ({
  id: r.id,
  name: r.name,
  // With the robots that work there, or one: the other places are for as many as there are.
  plan: planOf({ ...siteOf(r, r.id), robots: siteOf(r, r.id).robots!.slice(0, r.robots?.length || 1) }),
  open: () => change(desk, () => {
    const { site, library } = desk.store.state;
    desk.start(siteOf(r, freshSite().id, freeName(r.name, site), (robot) => library.some((e) => e.id === robot)));
  }, () => desk.seeWork(r.seen)),
}));
