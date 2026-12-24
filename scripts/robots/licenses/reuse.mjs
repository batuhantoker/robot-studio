/** Licenses stated file by file, as REUSE (reuse.software) has it: a `.license` beside the file, or a REUSE.toml above it. */
import fs from 'node:fs';
import path from 'node:path';
import { readText } from './stated.mjs';

const TAG = /SPDX-License-Identifier:[ \t]*([^\n]+)/g;
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The licenses an expression like `(MIT OR Apache-2.0) AND CC-BY-4.0` names.
export const idsIn = (expression) => (expression.match(/[\w.+-]+/g) ?? []).filter((w) => !/^(AND|OR|WITH)$/.test(w));

export const tagsIn = (text) => [...new Set([...text.matchAll(TAG)].flatMap((m) => idsIn(m[1])))];

// `*` stays within a folder and `**` doesn't; a backslash takes the star literally.
const matches = (glob, rel) =>
  new RegExp(`^${glob.split(/(\\.|\*\*|\*)/).map((p) => (p === '**' ? '.*' : p === '*' ? '[^/]*' : escaped(p.replace(/^\\(.)$/, '$1')))).join('')}$`).test(rel);

// Only what a REUSE.toml holds: `[[annotations]]` tables of strings and lists of strings.
function annotations(text) {
  const strings = (value) => [...value.matchAll(/"(?:[^"\\]|\\.)*"|'[^']*'/g)].map(([s]) => (s[0] === '"' ? JSON.parse(s) : s.slice(1, -1)));
  return text.split(/^[ \t]*\[\[annotations\]\].*$/m).slice(1).map((table) => Object.fromEntries(
    [...table.matchAll(/^[ \t]*"?([\w-]+)"?[ \t]*=[ \t]*(\[[^\]]*\]|"(?:[^"\\]|\\.)*"|'[^']*')/gm)].map(([, key, value]) => [key, strings(value)]),
  ));
}

function annotated(file, dir) {
  const toml = path.join(dir, 'REUSE.toml');
  if (!fs.existsSync(toml)) return null;
  const rel = path.relative(dir, file).split(path.sep).join('/');
  // Of several that match, the last one holds.
  const table = annotations(readText(toml)).findLast((a) => a.path?.some((glob) => matches(glob, rel)));
  const ids = table?.['SPDX-License-Identifier']?.flatMap(idsIn) ?? [];
  return ids.length ? { ids, precedence: table.precedence?.[0] ?? 'closest' } : null;
}

// Ids for one file, or null where nothing states them; `dirs` runs from its folder to the top, `header` is its own notice.
export function reuseIds(file, dirs, header) {
  const beside = `${file}.license`;
  const own = fs.existsSync(beside) ? tagsIn(readText(beside)) : tagsIn(header ?? '');
  const above = dirs.map((dir) => annotated(file, dir)).filter(Boolean);
  const forced = above.findLast((a) => a.precedence === 'override');
  if (forced) return forced.ids;
  const added = above.filter((a) => a.precedence === 'aggregate').flatMap((a) => a.ids);
  const nearest = own.length ? own : (above.find((a) => a.precedence === 'closest')?.ids ?? []);
  const ids = [...new Set([...nearest, ...added])];
  return ids.length ? ids : null;
}
