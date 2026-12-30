/** The stage somebody asks for: a ready-made one, a link from the studio or a file, which can start from any of them. */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { MARK, unpacked } from '@/app/site/link/text';
import { STRETCH } from '@/app/site/trial/counts';
import { inNewNames } from '@/core/site/file/older';
import { misshapen, over, siteFrom } from '@/core/site/file/read';
import { listed } from '@/core/site/file/words';
import { CAD, type SiteFile, fileOf } from '@/core/site/file/write';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Site } from '@/core/site/types';
import { Wrong } from '../wrong';
import type { Library } from './library';
import { known } from './robots';

export interface Stage {
  site: Site;
  minutes: number;
}

export const STAGES = READY.map((r) => r.id);

async function linked(text: string): Promise<SiteFile> {
  const site = await unpacked(/^[\w-]*/.exec(text.slice(text.indexOf(MARK) + MARK.length))![0]);
  if (!site) throw new Wrong(['This link is incomplete, so there is no stage in it. In a terminal it has to stand in quotes.']);
  return fileOf(site);
}

/** `from` are the files that lead here, the last one first. */
async function fileFor(asked: string, dir: string, library: Library, from: readonly string[] = []): Promise<SiteFile> {
  const ready = READY.find((r) => r.id === asked), at = path.resolve(dir, asked), name = path.basename(asked);
  if (ready) {
    const ids = ready.robots ? new Set((await library()).robots.map((r) => `${CAD}${r.id}`)) : new Set();
    return fileOf(siteOf(ready, asked, undefined, (robot) => ids.has(robot)));
  }
  if (asked.includes(MARK)) return linked(asked);
  if (from.includes(at)) throw new Wrong([`${name} starts from itself.`]);
  const text = await readFile(at, 'utf8').catch(() => {
    throw new Wrong([`There is no stage or file called “${asked}”. The ready-made stages are ${listed(STAGES)}.`]);
  });
  let own: SiteFile;
  try {
    own = inNewNames(JSON.parse(text)) as SiteFile;
  } catch (e) {
    throw new Wrong([`${name} can’t be read as JSON: ${(e as Error).message}.`]);
  }
  const bad = misshapen(own);
  if (bad.length) throw new Wrong(from.length ? bad.map((w) => `${name}: ${w}`) : bad);
  if (!own.stage) return own;
  // Called after its file, so that several that start from the same stage can be told apart.
  return { ...over(await fileFor(own.stage, path.dirname(at), library, [at, ...from]), own), name: own.name ?? name.replace(/\.json$/i, '') };
}

export async function stageFor(asked: string, dir: string, library: Library, minutes?: number): Promise<Stage> {
  const missing: string[] = [], file = await known(await fileFor(asked, dir, library), library, missing), { site, wrong } = siteFrom(file), long = minutes ?? file.minutes ?? STRETCH;
  if (!(typeof long === 'number' && long >= STRETCH)) wrong.push(`A stage runs for ${STRETCH} minutes or more, not ${JSON.stringify(long)}.`);
  if (wrong.length || missing.length) throw new Wrong([...wrong, ...missing]);
  return { site, minutes: long };
}
