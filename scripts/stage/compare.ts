/** `--compare`: which arm does the job of a stage's robot best, and what each of them costs. */
import { type Able, type Attempt, type Tried, isAble, withArm } from '@/app/site/trial/compare';
import { jobOn, movedTo } from '@/app/site/trial/spot';
import { readBuildQuery } from '@/core/build/link';
import { EVEN, cheapest, quickest } from '@/core/cost/choice';
import { unfenced } from '@/core/cost/robot';
import { DEFAULT_EFFECTOR, EFFECTOR_KINDS, isEffectorKind } from '@/core/robot/effectors/kinds';
import type { EffectorKind } from '@/core/robot/schema/types';
import { listed } from '@/core/site/file/read';
import { fileOf, isBuilt } from '@/core/site/file/write';
import { layout } from '@/core/site/layout';
import { nameOf } from '@/core/site/people/jobs/words';
import { WEARS, hasJob } from '@/core/site/robots/fields';
import type { Placement, Site } from '@/core/site/types';
import { partsTold, sum } from './cost';
import { type Arm, called } from './library';
import type { Stage } from './source';
import { percent, table, wrapped } from './told';
import { Wrong } from './wrong';

/** The robot whose job it is about; with several, somebody has to say which. */
function whose({ robots = [] }: Site, key?: string): Placement {
  const busy = robots.filter((r) => r.entry && hasJob(r.set)), its = key ? busy.find((r) => r.key === key) : busy[0], all = listed(busy.map((r) => r.key), 'or');
  if (!busy.length) throw new Wrong(['No robot has a job on this stage, so there is nothing to compare.']);
  if (!its) throw new Wrong([`There is no robot “${key}” with a job. It could be ${all}.`]);
  if (!key && busy.length > 1) throw new Wrong([`Several robots have a job here. Say which one it is about with --for ${all}.`]);
  return its;
}

/** What it holds things with; the others get the same. */
function toolOf(entry: string): EffectorKind {
  const tool = isBuilt(entry) ? readBuildQuery(new URLSearchParams(entry))?.build.tool : entry.split(WEARS)[1];
  return isEffectorKind(tool) && EFFECTOR_KINDS[tool].grips ? tool : DEFAULT_EFFECTOR;
}

/** One for each arm that is asked for, or for all there are. */
export function attempts({ site, minutes }: Stage, arms: readonly Arm[], names: readonly string[], key?: string): Attempt[] {
  const its = whose(site, key), found = names.map((n) => called(arms, n.split(/\s+/))), none = names.filter((_, i) => !found[i].length);
  if (none.length) throw new Wrong([`The library has no arm called ${listed(none.map((n) => `“${n}”`), 'or')}. Those it has are listed with --robots.`]);
  const tool = toolOf(its.entry!), needs = jobOn(site, its.key), some = new Set(found.flat());
  return arms.filter((a) => !names.length || some.has(a)).map(({ id }) => ({ site, key: its.key, arm: id, tool, needs, minutes }));
}

/** The one to take, and the stage with it in its place. */
export const best = (all: readonly Tried[]): Able | null => cheapest(quickest(all.filter(isAble)));
export const withBest = ({ site, key, tool }: Attempt, { arm, place }: Able): Site => movedTo(withArm(site, key, arm, tool), key, place);

/** Where it stands, as the file of a stage has it. */
function placeOf(job: Attempt, its: Able) {
  const { place, stand } = fileOf(withBest(job, its)).robots![job.key]!;
  return { place, stand: Number(stand) };
}

export const written = (job: Attempt, tried: Tried) => (isAble(tried) ? { ...tried, ...placeOf(job, tried) } : tried);

function verdict(able: readonly Able[], its: Able, of: number): string[] {
  const even = quickest(able), least = cheapest(able)!, open = even.filter((a) => a.cost.unpriced), less = Math.round(100 * (1 - least.rate / Math.max(...able.map((a) => a.rate))));
  const names = (all: readonly Able[]) => listed(all.map((a) => a.title)), then = `With it: ${its.verdict}`;
  if (able.length === 1) return [...(of > 1 ? [`Only the ${its.title} can do it.`] : []), then];
  return [
    ...(even.length === 1 ? [`Take the ${its.title}: it makes the most.`, then]
      : its.cost.unpriced ? [`The ${names(even)} make the most. What they cost isn’t known.`]
      : [`Take the ${its.title}: of the ${even.length} that make the most, it costs the least.`, then]),
    ...(open.length && !its.cost.unpriced ? [`What the ${names(open)} cost${open.length > 1 ? '' : 's'} isn’t known.`] : []),
    ...(least !== its && !least.cost.unpriced ? [`The ${least.title} costs the least of all, and makes ${less}% less than the quickest.`] : []),
    ...(even.length > 1 ? [`What is within ${percent(EVEN)} of the most counts as the same.`] : []),
  ];
}

/** Those that can't, by what keeps them from it: the most common reason first. */
function whysTold(tried: readonly Tried[]): string[] {
  const whys = new Map<string, string[]>();
  for (const t of tried) if (!isAble(t)) whys.set(t.why, [...(whys.get(t.why) ?? []), t.title]);
  return [...whys].sort((a, b) => b[1].length - a[1].length).flatMap(([why, titles]) => wrapped(`${why}: ${titles.join(', ')}.`, '  ', '    '));
}

/** Who does it, the one to take with all its parts, and who can't. */
export function compareTold(job: Attempt, tried: readonly Tried[], arms: readonly Arm[]): string {
  const { site, key, minutes } = job, { from, at, to } = site.robots!.find((r) => r.key === key)!.set!, there = layout(site), name = (id: unknown) => nameOf(there, String(id));
  const able = tried.filter(isAble).sort((a, b) => b.rate - a.rate), its = best(tried), lifts = new Map(arms.map((a) => [a.id, a.payload])), without = whysTold(tried);
  const does = [from && `from ${name(from)}`, at && `through ${name(at)}`, to && `to ${name(to)}`].filter(Boolean).join(' ');
  const rows = able.map((a) => {
    const { place, stand } = placeOf(job, a);
    return [a.title, String(Math.round(a.rate)), percent(a.works), lifts.get(a.arm) ? `${lifts.get(a.arm)} kg` : '', JSON.stringify(place).replaceAll(',', ', '), stand ? `${stand.toFixed(1)} m` : '', sum(a.cost), a.cost.estimate ? 'estimate' : ''];
  });
  return [
    `${site.name}: ${does}, ${minutes} min each`, '',
    ...(its ? [table([['', 'an hour', 'working', 'lifts', 'place', 'stand', 'costs', ''], ...rows], 'lrrrlrrl'), '', ...verdict(able, its, tried.length), '', partsTold(its.parts), ...[unfenced(its.arm)].filter(Boolean)] : ['None of them can do it.']),
    ...(without.length ? ['', `${tried.length - able.length} can’t do it:`, ...without] : []),
  ].join('\n');
}
