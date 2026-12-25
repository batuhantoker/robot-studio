import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

/** The names that paints and shapes are kept under, as they are written, by the file they are in. */
function names(call: string): Map<string, string[]> {
  const found = new Map<string, string[]>(), root = 'src/scene/site';
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))) {
    for (const [, name] of readFileSync(`${root}/${file}`, 'utf8').matchAll(new RegExp(`\\b${call}\\([\`'"]([^\`'"]+)[\`'"],`, 'g'))) {
      const key = name.replace(/\$\{[^}]*\}/g, '*');
      found.set(key, [...(found.get(key) ?? []), file]);
    }
  }
  return found;
}

it.each(['once', 'fused'])('keeps nothing under a name that something else has (%s)', (call) => {
  const all = names(call);
  expect(all.size).toBeGreaterThan(5);
  expect([...all].filter(([, files]) => new Set(files).size > 1)).toEqual([]);
});
