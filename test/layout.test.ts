/** House rules for the files themselves: none over 200 lines, and every test where its source sits. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const LIMIT = 200;
const filesIn = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));

it('keeps every code file at 200 lines or fewer', () => {
  const lengths = ['src', 'test', 'scripts'].flatMap(filesIn).filter((f) => /\.(ts|mjs|js|css|py)$/.test(f))
    .map((f) => [f, readFileSync(f, 'utf8').split('\n').length - 1] as const);
  expect(lengths.length).toBeGreaterThan(500);
  expect(lengths.filter(([, n]) => n > LIMIT)).toEqual([]);
});

it('keeps every test in the folder of its source', () => {
  const stray = filesIn('test').filter((f) => f.endsWith('.test.ts')).map((f) => path.dirname(path.relative('test', f)))
    .filter((dir) => dir !== '.' && !existsSync(path.join('src', dir)) && !existsSync(path.join('src', `${dir}.ts`)) && !existsSync(dir));
  expect([...new Set(stray)]).toEqual([]);
});
