/** `--compare`: which arm does the job of a stage's robot best, and what each of them costs. */
import { advice, best } from '@/app/site/compare/advice';
import { type Arm, doesOf, toolOf } from '@/app/site/compare/arms';
import { type Able, type Attempt, type Tried, isAble, withArm } from '@/app/site/compare/tried';
import { called } from '@/app/site/file/robots';
import { jobOn, movedTo } from '@/app/site/trial/spot';
import { warned } from '@/core/cost/robot';
import { sum } from '@/core/cost/words';
import { listed } from '@/core/site/file/words';
import { CAD, fileOf } from '@/core/site/file/write';
import { layout } from '@/core/site/layout';
import { hasJob } from '@/core/site/robots/fields';
import { hourly } from '@/core/site/run/counts/duration';
import { coversBy } from '@/core/site/surface/tools';
import type { Placement, Site } from '@/core/site/types';
import type { Stage } from './asked/source';
import { partsTold } from './told/cost';
import { percent, table, wrapped } from './told/counts';
import { Wrong } from './wrong';

/** The robot whose job it is about; with several, somebody has to say which. */
function whose({ robots = [] }: Site, key?: string): Placement {
  const busy = robots.filter((r) => r.entry && hasJob(r.set)), its = key ? busy.find((r) => r.key === key) : busy[0], all = listed(busy.map((r) => r.key), 'or');
  if (!busy.length) throw new Wrong(['No robot has a job on this stage, so there is nothing to compare.']);
  if (!its) throw new Wrong([`There is no robot “${key}” with a job. It could be ${all}.`]);
  if (!key && busy.length > 1) throw new Wrong([`Several robots have a job here. Say which one it is about with --for ${all}.`]);
  return its;
}

/** One for each arm that is asked for, or for all there are. */
export function attempts({ site, minutes }: Stage, arms: readonly Arm[], names: readonly string[], key?: string): Attempt[] {
  const its = whose(site, key), found = names.map((n) => called(arms, n.split(/\s+/))), none = names.filter((_, i) => !found[i].length);
  if (none.length) throw new Wrong([`The library has no arm called ${listed(none.map((n) => `“${n}”`), 'or')}. Those it has are listed with --robots.`]);
  const tool = toolOf(its.entry!, its.set), needs = coversBy(tool) ? [] : jobOn(site, its.key), some = new Set(found.flat());
  return arms.filter((a) => !names.length || some.has(a)).map(({ id }) => ({ site, key: its.key, arm: id, tool, needs, minutes }));
}

/** The stage with an arm in the place that was found for it. */
export const withBest = ({ site, key, tool }: Attempt, { arm, place }: Able): Site => movedTo(withArm(site, key, arm, tool), key, place);

/** Where it stands, as the file of a stage has it. */
function placeOf(job: Attempt, its: Able) {
  const { place, stand } = fileOf(withBest(job, its)).robots![job.key]!;
  return { place, stand: Number(stand) };
}

export const written = (job: Attempt, tried: Tried) => (isAble(tried) ? { ...tried, ...placeOf(job, tried) } : tried);

/** Those that can't, by what keeps them from it: the most common reason first. Reasons that differ in a share are one, with whoever comes nearest first. */
function whysTold(tried: readonly Tried[]): string[] {
  const whys = new Map<string, { title: string; share: number }[]>();
  for (const { title, ...t } of tried) if ('why' in t) {
    const [share] = /\d+%/.exec(t.why) ?? [], why = share ? t.why.replace(share, 'this much') : t.why;
    whys.set(why, [...(whys.get(why) ?? []), { title: share ? `${title} (${share})` : title, share: parseInt(share ?? '0') }]);
  }
  return [...whys].sort((a, b) => b[1].length - a[1].length).flatMap(([why, all]) => wrapped(`${why}: ${all.sort((a, b) => b.share - a.share).map((o) => o.title).join(', ')}.`, '  ', '    '));
}

/** Who does it, the one to take with all its parts, and who can't. */
export function compareTold(job: Attempt, tried: readonly Tried[], arms: readonly Arm[]): string {
  const { site, key, tool, minutes } = job, { entry = '', set } = site.robots!.find((r) => r.key === key)!, does = doesOf(layout(site), set, tool), isOver = !!coversBy(tool), here = tried.find((t) => entry === `${CAD}${t.arm}`)?.arm, said = advice(tried, here);
  const able = tried.filter(isAble).sort((a, b) => b.rate - a.rate), its = best(tried, here), lifts = new Map(arms.map((a) => [a.id, a.payload])), without = whysTold(tried);
  const rows = able.map((a) => {
    const { place, stand } = placeOf(job, a);
    return [a.title, hourly(a.rate), percent(isOver ? a.gets! : a.works), lifts.get(a.arm) ? `${lifts.get(a.arm)} kg` : '', JSON.stringify(place).replaceAll(',', ', '), stand ? `${stand.toFixed(1)} m` : '', sum(a.cost), a.cost.estimate ? 'estimate' : ''];
  });
  return [
    `${site.name}: ${does}, ${isOver ? 'until a whole one is done' : `${minutes} min each`}`, '',
    ...(its ? [table([['', 'an hour', isOver ? 'done' : 'working', 'lifts', 'place', 'stand', 'costs', ''], ...rows], 'lrrrlrrl'), '', ...said, '', partsTold(its.parts), ...wrapped(warned(its.arm, tool)).filter(Boolean)] : said),
    ...(without.length ? ['', `${tried.length - able.length} can’t do it:`, ...without] : []),
  ].join('\n');
}
