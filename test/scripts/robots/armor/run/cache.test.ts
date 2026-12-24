/** Finished builds kept from one fetch to the next, and when their license is read again. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, it, vi } from 'vitest';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'builds-'));
vi.mock('../../../../../scripts/robots/paths.mjs', async (original) => ({ ...(await original() as object), ROBOTS_DIR: dir, ARMOR_OUT: path.join(dir, 'armor') }));
// @ts-expect-error The build scripts are plain JavaScript.
const { cachedEntry, saveEntry } = await import('../../../../../scripts/robots/armor/run/cache.mjs');
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const robot = { slug: 'x', title: 'X', vendor: 'V', description: 'd', base: 'fixed', tags: [], dirs: ['urdf'], url: 'https://example.com/x.urdf', sha256: 'a' };
const entry = { files: ['armor/x/robot.xml'], license: { spdx: 'MIT', file: null } };
const stamp = path.join(dir, 'armor', 'x', 'entry.json');

it('keeps the build but reads its license again when the rules or the notes for it have changed', () => {
  fs.mkdirSync(path.dirname(stamp), { recursive: true });
  fs.writeFileSync(path.join(dir, 'armor', 'x', 'robot.xml'), '<mujoco/>');
  saveEntry(robot, entry);
  expect(cachedEntry(robot)).toMatchObject({ entry: { license: { spdx: 'MIT' } }, licensed: true });
  expect(cachedEntry({ ...robot, licenseNote: 'read by hand' })).toMatchObject({ licensed: false });
  const { license, ...older } = JSON.parse(fs.readFileSync(stamp, 'utf8'));
  fs.writeFileSync(stamp, JSON.stringify(older));
  expect(cachedEntry(robot)).toMatchObject({ entry: { files: entry.files }, licensed: false });
  expect(cachedEntry({ ...robot, sha256: 'b' })).toBeNull();
});
