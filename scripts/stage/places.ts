/** `--places`: the robots at a line stand where they get the most done together. */
import { easedAt } from '@/app/site/compare/easing';
import { isNoWorse } from '@/core/site/check/all';
import { called } from '@/core/site/edit/change';
import type { Robots } from '@/core/site/edit/place';
import { upon } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { workedAt } from '@/core/site/line/built';
import { told, toldAll } from '@/core/site/robots/spot/line/told';
import type { Site } from '@/core/site/types';
import type { Stage } from './asked/source';
import { sideBySide } from './side';
import { percent, table } from './told/counts';
import { Wrong } from './wrong';

/** About what a robot takes up on the floor, as none has loaded here (m). */
const FOOT = 0.8, HIGH = 0.5;
const feet = ({ robots = [] }: Site): Robots => new Map(robots.map(({ key, at }) => [key, { at, solids: [{ part: 'foot', shape: 'box', at: upon(0, at.x, at.y, at.yaw), size: [FOOT, FOOT, HIGH] }] }]));

/** The stage with better places, and what is better with them. */
export async function placed({ site, ...stage }: Stage, root: string, progress: (of: number) => ((done: number) => void) | undefined): Promise<{ stage: Stage; says: string }> {
  const all = layout(site), ons = workedAt(all), robots = feet(site);
  if (!ons.length) throw new Wrong(['No robot works at a line on this stage, so there are no better places to look for.']);
  const { site: to, taken, best, isAll, wrong } = await easedAt(site, ons, (now, some, one) => sideBySide(root, some.map((on) => ({ site: now, on })), one), (next) => isNoWorse(next, all, robots), progress(ons.length));
  if (wrong) throw new Wrong([`Better places couldn’t be looked for: ${wrong.message}`]);
  const rows = [...taken, ...best].sort((a, b) => ons.indexOf(a.on) - ons.indexOf(b.on)).map(({ on, had, gets }) => [called(all.items.get(on)!.item), percent(had), percent(gets)]);
  const says = taken.length ? told(all, taken, isAll) : isAll ? toldAll(all, ons) : 'Found no better places for the robots.';
  return { stage: { ...stage, site: to }, says: [says, '', table([['', 'before', 'now'], ...rows], 'lrr'), ''].join('\n') };
}
