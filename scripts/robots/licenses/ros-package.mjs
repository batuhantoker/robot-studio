/** What a ROS package.xml says of the license of its package: names only, in many spellings. */
import fs from 'node:fs';
import path from 'node:path';
import { readText } from './stated.mjs';

const NAMES = {
  'apache-2.0': 'Apache-2.0',
  'apache 2.0': 'Apache-2.0',
  'asl 2.0': 'Apache-2.0',
  mit: 'MIT',
  'bsd-3-clause': 'BSD-3-Clause',
  'bsd-3': 'BSD-3-Clause',
};
const FAMILIES = [/apache|asl/i, /bsd/i, /mit/i, /lgpl/i, /gpl/i, /cc[- ]by/i, /cern/i, /mulan/i];
// Packages made from a template say TODO, which names nothing.
const UNFILLED = /^(todo|tbd|unknown|none)$/i;

const familyOf = (name) => FAMILIES.findIndex((family) => family.test(name));
export const spdxOf = (name) => NAMES[name.toLowerCase()] ?? null;
export const isNamed = (name) => familyOf(name) >= 0;
export const sameFamily = (a, b) => familyOf(a) === familyOf(b);

// The nearest package.xml in `dirs`, which run from a file's folder upwards, and the licenses it names.
export function declaredAbove(dirs) {
  const file = dirs.map((dir) => path.join(dir, 'package.xml')).find(fs.existsSync);
  if (!file) return null;
  const xml = readText(file).replace(/<!--[\s\S]*?-->/g, '');
  const names = [...xml.matchAll(/<license[^>]*>\s*([^<]+?)\s*<\/license>/g)].map((m) => m[1]).filter((name) => !UNFILLED.test(name));
  return { file, names };
}
