/** Stages that are written down as text, and what one can start from besides another file. */
import { inNewNames } from '../../../core/site/file/older';
import { misshapen } from '../../../core/site/file/read';
import { CAD, type SiteFile, fileOf } from '../../../core/site/file/write';
import { READY, siteOf } from '../../../core/site/ready/all';
import type { Catalog } from '../../library/catalog';
import { MARK, unpacked } from '../link/text';

/** What the file of this name says, with the names that things have now, and a sentence for each thing that is wrong with it as a whole. */
export function written(text: string, name: string): { file: SiteFile; wrong: string[] } {
  try {
    const file = inNewNames(JSON.parse(text)) as SiteFile;
    return { file, wrong: misshapen(file) };
  } catch (e) {
    return { file: {}, wrong: [`${name} can’t be read as JSON: ${(e as Error).message}.`] };
  }
}

/** A file that starts from another one is called after itself, so that several that start from the same can be told apart. */
export const stemOf = (name: string): string => name.replace(/\.json$/i, '');

/** A ready-made stage by its id, or the one that a link has in it; null for a link that is incomplete, and nothing for what is neither. */
export async function startOf(asked: string, catalog: () => Promise<Catalog | null>): Promise<SiteFile | null | undefined> {
  const ready = READY.find((r) => r.id === asked), at = asked.indexOf(MARK);
  if (ready) {
    const ids = new Set(ready.robots && (await catalog())?.robots.map((r) => `${CAD}${r.id}`));
    return fileOf(siteOf(ready, asked, undefined, (robot) => ids.has(robot)));
  }
  if (at < 0) return undefined;
  const site = await unpacked(/^[\w-]*/.exec(asked.slice(at + MARK.length))![0]);
  return site && fileOf(site);
}
