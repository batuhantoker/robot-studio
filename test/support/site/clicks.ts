/** Puts a stage together by clicks on cards alone, as the studio does: each thing lands, and is selected for the next one. */
import { type Asked, type Landed, landed } from '@/core/site/edit/landing/where';
import type { Robots } from '@/core/site/edit/place';
import { flat, upon } from '@/core/site/frames';
import { kindOf } from '@/core/site/kinds';
import { type Layout, layout } from '@/core/site/layout';
import type { Site, Spot } from '@/core/site/types';
import { site } from './made';

/** An arm that stands at a spot, bolted to the floor. */
export const arm = (at: Spot = flat(), wide = 0.4): Robots =>
  new Map([['main', { at, solids: [{ part: 'base', shape: 'box', at: upon(0, at.x, at.y, at.yaw), size: [wide, wide, 0.5] }] }]]);

/** A click on a card, on a stage as it is. */
export const click = (on: Site | Layout, kind: string, asked: Partial<Asked> = {}, set = {}): Landed =>
  landed('site' in on ? on : layout(on), kindOf(kind)!, { view: flat(), picked: [], robots: new Map(), ...asked }, set);

/** One card after another; an item's id in place of a kind selects that one first. */
export function clicks(kinds: readonly string[], asked: Partial<Asked> = {}, from: Site = site()): { site: Site; ids: string[]; notes: string[] } {
  let picked = asked.picked ?? [], now = from;
  const ids: string[] = [], notes: string[] = [];
  for (const kind of kinds) {
    if (now.items.some((i) => i.id === kind)) { picked = [kind]; continue; }
    const { site: next, id, note } = click(now, kind, { ...asked, picked });
    [now, picked] = [next, id ? [id] : picked];
    ids.push(id);
    if (note) notes.push(note);
  }
  return { site: now, ids, notes };
}
