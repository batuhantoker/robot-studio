/** What goes to the public site: the robots that may, their texts beside them. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { attributionPage } from '../../../../scripts/robots/pack/page.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { publishable } from '../../../../scripts/robots/pack/select.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { writePack } from '../../../../scripts/robots/pack/write.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pack-')), from = path.join(dir, 'robots'), to = path.join(dir, 'out');
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
const robot = (id: string, spdx: string | null) => ({ id, title: id, maker: 'Maker', files: [`${id}/robot.xml`], license: { spdx, file: `${id}/LICENSE`, source: 'https://example.com' } });

it('leaves out a robot whose license is unclear, even with its text beside it', () => {
  const robots = [robot('free', 'BSD-3-Clause'), robot('ur15', null)];
  for (const { id } of robots) {
    fs.mkdirSync(path.join(from, id), { recursive: true });
    fs.writeFileSync(path.join(from, id, 'robot.xml'), '<mujoco/>');
    fs.writeFileSync(path.join(from, id, 'LICENSE'), id);
  }
  const { kept, dropped } = publishable(robots);
  expect(dropped.map((r: { id: string }) => r.id)).toEqual(['ur15']);
  writePack(from, to, { version: 1, robots: kept });
  expect(fs.readdirSync(to).sort()).toEqual(['free', 'index.json']);
  expect(fs.readFileSync(path.join(to, 'free', 'LICENSE'), 'utf8')).toBe('free');
  expect(attributionPage(kept, dropped.length)).toContain('1 robots whose upstream states no license that allows it are not published here.');
});
