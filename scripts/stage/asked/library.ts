/** Where a command without a page finds the robots: in this folder once they have been fetched, else in the published pack. */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { type Catalog, asksWith, loadCatalog } from '@/app/library/catalog';
import { Wrong } from '../wrong';

export interface Place {
  root: string;
  /** The address of the published pack. */
  pack: string;
}

/** The list of robots, read once and only when somebody asks for it. */
export type Library = () => Promise<Catalog>;

export function libraryAt({ root, pack }: Place): Library {
  const here = path.join(root, 'public', 'robots');
  asksWith(existsSync(path.join(here, 'index.json'))
    ? async (file) => new Response(await readFile(path.join(here, file)), { headers: { 'content-type': file.endsWith('.json') ? 'application/json' : 'application/octet-stream' } })
    : (file, init) => fetch(pack + file, init));
  let read: Promise<Catalog> | null = null;
  return () => (read ??= loadCatalog().then((all) => all ?? Promise.reject(new Wrong(['The list of robots can’t be read. Check your connection, or fetch the robots with npm run robots:fetch.']))));
}

/** People write KR16, KR-16 and KR 16. */
const plain = (name: string): string => name.toLowerCase().replace(/[\s-]+/g, '');

/** Those whose name or id has all of these words in it. */
export const called = <T extends { id: string; title: string }>(all: readonly T[], words: readonly string[]): T[] =>
  all.filter(({ id, title }) => words.every((w) => [id, title].some((its) => plain(its).includes(plain(w)))));
