/** `npm run stage`: works stages out without a browser. */
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { best } from '@/app/site/compare/advice';
import { type Arm, armsIn } from '@/app/site/compare/arms';
import { type Tried, tried } from '@/app/site/compare/tried';
import { productFile } from '@/app/site/file/product';
import { called } from '@/app/site/file/robots';
import { MARK, packed } from '@/app/site/link/text';
import { STRETCH } from '@/app/site/trial/counts';
import { betterOn } from '@/app/site/trial/line';
import { type Result, trial } from '@/app/site/trial/run';
import { spotsFor } from '@/app/site/trial/spots';
import { listed } from '@/core/site/file/words';
import { fileOf, textOf } from '@/core/site/file/write';
import { kindOf } from '@/core/site/kinds';
import { isWhole, products } from '@/core/site/products/all';
import { type Asked, USAGE, readArgs } from './asked/args';
import { type Library, type Place, libraryAt } from './asked/library';
import { type Stage, stageFor } from './asked/source';
import { attempts, compareTold, withBest, written } from './compare';
import { placed } from './places';
import { SIDE, besides, sideBySide } from './side';
import { compared, told } from './told/counts';
import { goodsTold } from './told/goods';
import { armsTold, kindsTold } from './told/lists';
import { productsTold } from './told/products';
import { Wrong } from './wrong';

/** Where `npm run dev` shows the studio. */
const LOCAL = 'http://localhost:5173/';

/** npm runs it in the project's folder, wherever its user is. */
const here = process.env.INIT_CWD ?? process.cwd();

const taken = (name: string) => new Wrong([`${name} is there already. Take another name, or delete it first.`]);

/** A stage that somebody has written isn't written over. */
async function put(name: string, text: string, flag: 'w' | 'wx'): Promise<void> {
  await writeFile(path.resolve(here, name), text, { flag }).catch((e: NodeJS.ErrnoException) => {
    throw e.code === 'EEXIST' ? taken(name) : new Wrong([`${name} can’t be written: ${e.code === 'ENOENT' ? 'there is no such folder' : e.message}.`]);
  });
}

const isIn = (name: string, stage: string): string => `${stage} is in ${name} now. Run it with: npm run stage -- ${name}`;

/** Writes the stage down, and says how to run it. */
async function keep(name: string, { site, minutes }: Stage): Promise<string> {
  const { name: called, ...rest } = fileOf(site);
  await put(name, textOf({ name: called, ...(minutes > STRETCH && { minutes }), ...rest }), 'wx');
  return isIn(name, called!);
}

const all = (what: unknown): string => `${JSON.stringify(what, null, 2)}\n`;

/** How far it is, for somebody who watches. */
function progress(of: number): ((done: number) => void) | undefined {
  if (process.stderr.isTTY) return (done) => process.stderr.write(done < of ? `\r${done} of ${of} tried` : '\r\x1b[K');
}

/** All of them, or everything that is wrong with any. */
async function stagesFor(words: readonly string[], read: (word: string) => Promise<Stage>): Promise<Stage[]> {
  const wrong: string[] = [], all: Stage[] = [];
  for (const word of words) {
    try {
      all.push(await read(word));
    } catch (e) {
      if (!(e instanceof Wrong)) throw e;
      wrong.push(...e.all.map((w) => (words.length > 1 ? `${path.basename(word)}: ${w}` : w)));
    }
  }
  if (wrong.length) throw new Wrong(wrong);
  return all;
}

/** Prints how the arms do, before anything is written that could fail. */
async function comparison(stage: Stage, { words: [, ...names], for: key, results, save }: Asked, root: string, arms: readonly Arm[]): Promise<string> {
  const jobs = attempts(stage, arms, names, key), title = (i: number) => arms.find((a) => a.id === jobs[i].arm)!.title;
  const got = (await sideBySide(root, jobs, progress(jobs.length))).map((r, i): Tried => (r instanceof Error ? { arm: jobs[i].arm, title: title(i), why: `Couldn’t be tried: ${r.message}` } : r)), its = best(got);
  console.log(compareTold(jobs[0], got, arms));
  if (results) await put(results, all(got.map((t) => written(jobs[0], t))), 'w');
  return save && its ? `\n${await keep(save, { ...stage, site: withBest(jobs[0], its) })}` : '';
}

/** What it is asked for, as text; what it has counted is printed even where a stage couldn't run. */
async function answer(asked: Asked, root: string, library: Library, run: (stage: Stage) => Promise<Result>): Promise<string> {
  const { words, minutes, results, save } = asked;
  if (asked.help) return USAGE;
  if (asked.kinds) {
    const no = words.filter((w) => !kindOf(w));
    if (no.length) throw new Wrong([`There is no kind of thing called ${listed(no.map((w) => `“${w}”`), 'or')}.`]);
    return kindsTold(words);
  }
  if (asked.robots) return armsTold(called(armsIn(await library()), words));
  if (asked.products) {
    const no = words.filter((w) => !isWhole(w)), [one] = words;
    if (no.length) throw new Wrong([`There is no product called ${listed(no.map((w) => `“${w}”`), 'or')}. There are ${listed(products().map((p) => p.id))}.`]);
    if (!one) return productsTold();
    if (!save) return words.map((w) => textOf(productFile(w))).join('\n').trimEnd();
    await put(save, textOf(productFile(one)), 'wx');
    return isIn(save, productFile(one).name!);
  }
  if (asked.goods) return goodsTold();
  if (!words.length) throw new Wrong([USAGE]);

  const stages = await stagesFor(asked.compare ? words.slice(0, 1) : words, (word) => stageFor(word, here, library, minutes));
  if (save && existsSync(path.resolve(here, save))) throw taken(save);
  if (asked.places) {
    const { stage, says } = await placed(stages[0], root, progress);
    console.log(says);
    stages[0] = stage;
  }
  const [first] = stages;
  if (asked.link) return `${LOCAL}${MARK}${await packed(first.site)}`;
  if (asked.compare) return comparison(first, asked, root, armsIn(await library()));
  if (save) return keep(save, first);

  const got = stages.length > 1 ? await sideBySide(root, stages) : [await run(first).catch((e: Error) => e)], ran = got.filter((r): r is Result => !(r instanceof Error));
  if (ran.length) console.log(stages.length > 1 ? compared(ran) : told(ran[0]));
  if (results) await put(results, all(ran), 'w');
  if (ran.length < got.length) throw new Wrong(got.flatMap((r, i) => (r instanceof Error ? [`${stages[i].site.name} can’t run: ${r.message}`] : [])));
  return '';
}

export async function main(args: string[], place: Place): Promise<number> {
  const library = libraryAt(place), run = async ({ site, minutes }: Stage) => trial(site, site.robots?.length ? await library() : null, { minutes });
  if (args[0] === SIDE) return besides(async (job) => ('arm' in job ? tried(job, await library()) : 'on' in job ? betterOn(job.site, job.on, await library()) : 'keys' in job ? spotsFor(job, await library()) : run(job)));
  try {
    const said = await answer(readArgs(args), place.root, library, run);
    if (said) console.log(said);
    return 0;
  } catch (e) {
    if (!(e instanceof Wrong)) throw e;
    console.error(e.message);
    return 1;
  }
}
