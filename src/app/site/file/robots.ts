/** The robots of a stage's file as the library has them: by their id, by what people call them, or built from parts by the address of the builder. */
import { buildQuery, readBuildQuery } from '../../../core/build/link';
import { armPart, basePart } from '../../../core/build/parts/table';
import { listed } from '../../../core/site/file/words';
import { CAD, type SiteFile, isBuilt } from '../../../core/site/file/write';
import type { Catalog } from '../../library/catalog';
import { buildEntries } from '../../library/entries';
import { armsIn } from '../compare/arms';

/** People write KR16, KR-16 and KR 16. */
const plain = (name: string): string => name.toLowerCase().replace(/[\s-]+/g, '');

/** Those whose name or id has all of these words in it. */
export const called = <T extends { id: string; title: string }>(all: readonly T[], words: readonly string[]): T[] =>
  all.filter(({ id, title }) => words.every((w) => [id, title].some((its) => plain(its).includes(plain(w)))));

const alike = (a: string, b: string): number => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n; };

/** Those with an id that begins like this one. */
function near(name: string, ids: readonly string[]): string[] {
  const bare = (id: string) => id.replace(/^armor-/, ''), all = ids.map((id) => ({ id, n: alike(bare(id), bare(name.toLowerCase())) })), most = Math.max(...all.map((a) => a.n));
  return most > 1 ? all.filter((a) => a.n === most).slice(0, 6).map((a) => a.id) : [];
}

/** Puts in the ids, and adds a sentence to `wrong` for each robot that isn't there; `where` says in one where those are listed that are. */
export function known(file: SiteFile, catalog: Catalog | null, wrong: string[], where: string): SiteFile {
  const arms = catalog ? armsIn(catalog) : [], all = new Set(buildEntries(catalog, []).map((e) => e.id)), there = (id: string) => all.has(id.includes(':') ? id : `${CAD}${id}`);
  const builtOf = (key: string, name: string): string => {
    const asked = readBuildQuery(new URLSearchParams(name.replace(/^.*\?/, '')));
    if (!asked) wrong.push(`${key}: ${name} is incomplete. It is build=<base>.<arm>.<tool>, as in the address of a robot that you built.`);
    else for (const [part, id, fits] of [['base', asked.build.base, basePart], ['arm', asked.build.arm, armPart]] as const) if (!fits(id) || !there(id)) wrong.push(`${key}: the library has no ${part} called “${id}”.`);
    // In an address its name is written in another way than in a file.
    return asked && name.includes('?') ? Object.entries(buildQuery(asked.build, asked.name)).filter(([, v]) => v !== null).map((p) => p.join('=')).join('&') : name;
  };
  const idOf = (key: string, name: string): string => {
    if (isBuilt(name)) return builtOf(key, name);
    const id = name.startsWith(CAD) ? name.slice(CAD.length) : name;
    if (there(id)) return id;
    const isPlain = !id.includes(':'), found = isPlain ? called(arms, id.split(/\s+/)).map((a) => a.id) : [];
    if (found.length === 1) return found[0];
    const close = found.length ? found.slice(0, 6) : isPlain ? near(id, arms.map((a) => a.id)) : [];
    wrong.push(found.length ? `${key}: “${name}” could be ${listed(close, 'or')}.` : `${key}: the library has no robot “${name}”. ${close.length ? `It has ${listed(close)}.` : where}`);
    return id;
  };
  const robots = Object.entries(file.robots ?? {}).map(([key, its]) => [key, typeof its?.robot === 'string' ? { ...its, robot: idOf(key, its.robot) } : its]);
  return { ...file, robots: Object.fromEntries(robots) };
}
