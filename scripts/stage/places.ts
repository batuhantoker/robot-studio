/** `--places`: robots stand where they get to everything, and those at a line where they get the most done together. */
import { easedAt } from '@/app/site/compare/easing';
import { movedTold, noneTold, sorted } from '@/app/site/compare/freed';
import { isBringing } from '@/app/site/compare/stage';
import { movedTo } from '@/app/site/trial/spot';
import { isNoWorse } from '@/core/site/check/all';
import { called } from '@/core/site/edit/change';
import type { Robots } from '@/core/site/edit/place';
import { upon } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { workedAt } from '@/core/site/line/built';
import { told, toldAll } from '@/core/site/robots/spot/line/told';
import type { Place } from '@/core/site/robots/spot/look';
import type { Site } from '@/core/site/types';
import type { Stage } from './asked/source';
import { sideBySide } from './side';
import { percent, table } from './told/counts';
import { spotCells, spotOf } from './told/spots';
import { Wrong } from './wrong';

/** About what a robot takes up on the floor, as none has loaded here (m). */
const FOOT = 0.8, HIGH = 0.5;
const feet = ({ robots = [] }: Site): Robots => new Map(robots.map(({ key, at }) => [key, { at, solids: [{ part: 'foot', shape: 'box', at: upon(0, at.x, at.y, at.yaw), size: [FOOT, FOOT, HIGH] }] }]));

const failed = ({ message }: Error) => new Wrong([`Better places couldn’t be looked for: ${message}`]);

/** Those that bring things and get stuck, in a run or later on, go to where they don't. */
async function freed(stage: Stage, root: string): Promise<{ site: Site; says: string[] }> {
  const { site } = stage, [ran] = await sideBySide(root, [stage]);
  if (ran instanceof Error) throw failed(ran);
  const { seeks: keys } = ran, others = ran.robots.map((r) => r.id).filter((key) => !keys.includes(key) && isBringing(site, key)), nameOf = (key: string) => ran.robots.find((r) => r.id === key)!.name;
  const [gives] = await sideBySide(root, [{ site, keys, others }]);
  if (gives instanceof Error) throw failed(gives);
  if (!Object.keys(gives).length) return { site, says: ['Robots that bring things get to everything from where they stand.'] };
  const { moved, left } = sorted(gives), to = moved.reduce((all, key) => movedTo(all, key, gives[key] as Place), site);
  return {
    site: to,
    says: [
      ...(moved.length ? [movedTold(moved.map(nameOf)), '', table([['', 'place', 'stand'], ...moved.map((key) => [nameOf(key), ...spotCells(spotOf(to, key))])], 'llr')] : []),
      ...left.map((key) => noneTold(nameOf(key), gives[key] as string)),
    ],
  };
}

/** Those at a line go to where they get the most done together. */
async function eased(site: Site, ons: readonly string[], root: string, progress: (of: number) => ((done: number) => void) | undefined): Promise<{ site: Site; says: string[] }> {
  const all = layout(site), robots = feet(site);
  const { site: to, taken, best, isAll, wrong } = await easedAt(site, ons, (now, some, one) => sideBySide(root, some.map((on) => ({ site: now, on })), one), (next) => isNoWorse(next, all, robots), progress(ons.length));
  if (wrong) throw failed(wrong);
  const rows = [...taken, ...best].sort((a, b) => ons.indexOf(a.on) - ons.indexOf(b.on)).map(({ on, had, gets }) => [called(all.items.get(on)!.item), percent(had), percent(gets)]);
  return { site: to, says: [taken.length ? told(all, taken, isAll) : isAll ? toldAll(all, ons) : 'Found no better places for the robots.', '', table([['', 'before', 'now'], ...rows], 'lrr')] };
}

/** The stage with better places, and what is better with them. */
export async function placed(stage: Stage, root: string, progress: (of: number) => ((done: number) => void) | undefined): Promise<{ stage: Stage; says: string }> {
  const ons = workedAt(layout(stage.site)), isAny = stage.site.robots?.some((r) => isBringing(stage.site, r.key)), says: string[] = [];
  let { site } = stage;
  if (!isAny && !ons.length) throw new Wrong(['No robot brings things or works at a line on this stage, so there are no better places to look for.']);
  const goes = (to: { site: Site; says: string[] }) => { [site] = [to.site, says.push(...to.says, '')]; };
  if (isAny) goes(await freed(stage, root));
  if (ons.length) goes(await eased(site, ons, root, progress));
  return { stage: { ...stage, site }, says: says.join('\n') };
}
