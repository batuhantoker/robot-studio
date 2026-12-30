/** The stage somebody asks for: a ready-made one, a link from the studio or a file, which can start from any of them. */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { known } from '@/app/site/file/robots';
import { startOf, stemOf, written } from '@/app/site/file/source';
import { STRETCH } from '@/app/site/trial/counts';
import { over, siteFrom } from '@/core/site/file/read';
import { listed } from '@/core/site/file/words';
import type { SiteFile } from '@/core/site/file/write';
import { READY } from '@/core/site/ready/all';
import type { Site } from '@/core/site/types';
import { Wrong } from '../wrong';
import type { Library } from './library';

export interface Stage {
  site: Site;
  minutes: number;
}

export const STAGES = READY.map((r) => r.id);

/** `from` are the files that lead here, the last one first. */
async function fileFor(asked: string, dir: string, library: Library, from: readonly string[] = []): Promise<SiteFile> {
  const start = await startOf(asked, library), at = path.resolve(dir, asked), name = path.basename(asked);
  if (start) return start;
  if (start === null) throw new Wrong(['This link is incomplete, so there is no stage in it. In a terminal it has to stand in quotes.']);
  if (from.includes(at)) throw new Wrong([`${name} starts from itself.`]);
  const text = await readFile(at, 'utf8').catch(() => {
    throw new Wrong([`There is no stage or file called “${asked}”. The ready-made stages are ${listed(STAGES)}.`]);
  });
  const { file: own, wrong } = written(text, name);
  if (wrong.length) throw new Wrong(from.length ? wrong.map((w) => (w.startsWith(name) ? w : `${name}: ${w}`)) : wrong);
  return own.stage ? { ...over(await fileFor(own.stage, path.dirname(at), library, [at, ...from]), own), name: own.name ?? stemOf(name) } : own;
}

export async function stageFor(asked: string, dir: string, library: Library, minutes?: number): Promise<Stage> {
  const missing: string[] = [], raw = await fileFor(asked, dir, library), hasRobots = Object.keys(raw.robots ?? {}).length > 0;
  const file = hasRobots ? known(raw, await library(), missing, 'Those it has are listed with --robots.') : raw, { site, wrong } = siteFrom(file), long = minutes ?? file.minutes ?? STRETCH;
  if (!(typeof long === 'number' && long >= STRETCH)) wrong.push(`A stage runs for ${STRETCH} minutes or more, not ${JSON.stringify(long)}.`);
  if (wrong.length || missing.length) throw new Wrong([...wrong, ...missing]);
  return { site, minutes: long };
}
