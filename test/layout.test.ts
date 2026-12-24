/** House rules for the files themselves: none over 200 lines, each source in a layer and a topic, and every test where its source sits. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const LIMIT = 200;
const LAYERS = ['app', 'cad', 'core', 'physics', 'scene', 'ui'];
const filesIn = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
const codeIn = (dir: string) => filesIn(dir).filter((f) => /\.(ts|mjs|js|css|py)$/.test(f));

it('keeps every code file at 200 lines or fewer', () => {
  const lengths = ['src', 'test', 'scripts'].flatMap(codeIn).map((f) => [f, readFileSync(f, 'utf8').split('\n').length - 1] as const);
  expect(lengths.length).toBeGreaterThan(500);
  expect(lengths.filter(([, n]) => n > LIMIT)).toEqual([]);
});

it('keeps every source file in a layer and a topic', () => {
  const stray = codeIn('src').map((f) => f.split(path.sep)).filter(([, layer, ...rest]) => !LAYERS.includes(layer) || rest.length < 2);
  expect(stray.map((f) => f.join('/'))).toEqual(['src/app/main.ts']);
});

it('keeps every test in the folder of its source', () => {
  const stray = filesIn('test').filter((f) => f.endsWith('.test.ts')).map((f) => path.dirname(path.relative('test', f)))
    .filter((dir) => dir !== '.' && !existsSync(path.join('src', dir)) && !existsSync(path.join('src', `${dir}.ts`)) && !existsSync(dir));
  expect([...new Set(stray)]).toEqual([]);
});
