/** `npm run stage`: works stages out without a browser. */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { MARK, packed } from '@/app/site/link/text';
import { STRETCH } from '@/app/site/trial/counts';
import { type Result, trial } from '@/app/site/trial/run';
import { listed } from '@/core/site/file/read';
import { fileOf, textOf } from '@/core/site/file/write';
import { kindOf } from '@/core/site/kinds';
import { type Asked, USAGE, readArgs } from './args';
import { type Library, type Place, armsIn, called, libraryAt } from './library';
import { armsTold, kindsTold } from './lists';
import { SIDE, besides, sideBySide } from './side';
import { type Stage, stageFor } from './source';
import { compared, told } from './told';
import { Wrong } from './wrong';

/** Where `npm run dev` shows the studio. */
const LOCAL = 'http://localhost:5173/';

/** npm runs it in the project's folder, wherever its user is. */
const here = process.env.INIT_CWD ?? process.cwd();

/** A stage that somebody has written isn't written over. */
async function put(name: string, text: string, flag: 'w' | 'wx'): Promise<void> {
  await writeFile(path.resolve(here, name), text, { flag }).catch((e: NodeJS.ErrnoException) => {
    if (e.code === 'EEXIST') throw new Wrong([`${name} is there already. Take another name, or delete it first.`]);
    throw new Wrong([`${name} can’t be written: ${e.code === 'ENOENT' ? 'there is no such folder' : e.message}.`]);
  });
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

/** What it is asked for, as text; what it has counted is printed even where a stage couldn't run. */
async function answer({ words, minutes, results, save, ...asked }: Asked, root: string, library: Library, run: (stage: Stage) => Promise<Result>): Promise<string> {
  if (asked.help) return USAGE;
  if (asked.kinds) {
    const no = words.filter((w) => !kindOf(w));
    if (no.length) throw new Wrong([`There is no kind of thing called ${listed(no.map((w) => `“${w}”`), 'or')}.`]);
    return kindsTold(words);
  }
  if (asked.robots) return armsTold(called(armsIn(await library()), words));
  if (!words.length) throw new Wrong([USAGE]);

  const stages = await stagesFor(words, (word) => stageFor(word, here, library, minutes)), [{ site }] = stages;
  if (asked.link) return `${LOCAL}${MARK}${await packed(site)}`;
  if (save) {
    const { name, ...rest } = fileOf(site);
    await put(save, textOf({ name, ...(stages[0].minutes > STRETCH && { minutes: stages[0].minutes }), ...rest }), 'wx');
    return `${name} is in ${save} now. Run it with: npm run stage -- ${save}`;
  }

  const all = stages.length > 1 ? await sideBySide(root, stages) : [await run(stages[0]).catch((e: Error) => e)], ran = all.filter((r): r is Result => !(r instanceof Error));
  if (ran.length) console.log(stages.length > 1 ? compared(ran) : told(ran[0]));
  if (results) await put(results, `${JSON.stringify(ran, null, 2)}\n`, 'w');
  if (ran.length < all.length) throw new Wrong(all.flatMap((r, i) => (r instanceof Error ? [`${stages[i].site.name} can’t run: ${r.message}`] : [])));
  return '';
}

export async function main(args: string[], place: Place): Promise<number> {
  const library = libraryAt(place), run = async ({ site, minutes }: Stage) => trial(site, site.robots?.length ? await library() : null, { minutes });
  if (args[0] === SIDE) return besides(run);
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
