/** A fetch that finds a finished build whose license was read by older rules. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, expect, it, vi } from 'vitest';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fetch-')), slug = path.join(dir, 'armor', 'x'), stamp = path.join(slug, 'entry.json');
vi.mock('../../../../../scripts/robots/paths.mjs', async (original) => ({
  ...(await original() as object), ROBOTS_DIR: dir, ARMOR_OUT: path.join(dir, 'armor'), ARMOR_CACHE: path.join(dir, 'cache'),
}));
const readAgain = vi.fn();
vi.mock('../../../../../scripts/robots/armor/licenses/read.mjs', () => ({ withFreshLicense: readAgain, readLicense: vi.fn() }));
// @ts-expect-error The build scripts are plain JavaScript.
const { saveEntry } = await import('../../../../../scripts/robots/armor/run/cache.mjs');
// @ts-expect-error The build scripts are plain JavaScript.
const { fetchArmor } = await import('../../../../../scripts/robots/armor/run/fetch-armor.mjs');
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const robot = { slug: 'x', title: 'X', vendor: 'V', description: 'd', base: 'fixed', tags: [], dirs: ['urdf'], url: 'https://example.com/x.urdf', sha256: 'a' };
const entry = { files: ['armor/x/robot.xml'], size_mb: 1, license: { spdx: 'MIT', file: null } };
const read = () => JSON.parse(fs.readFileSync(stamp, 'utf8'));
const run = async () => (await fetchArmor([robot])).entries.get('armor-x').license;

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  fs.mkdirSync(slug, { recursive: true });
  fs.writeFileSync(path.join(slug, 'robot.xml'), '<mujoco/>');
  saveEntry(robot, entry);
  const { license, ...older } = read();
  fs.writeFileSync(stamp, JSON.stringify(older));
});

it('reads it once and keeps the build', async () => {
  readAgain.mockImplementation(async (_, old) => ({ ...old, license: { spdx: 'BSD-3-Clause', file: null } }));
  expect(await run()).toMatchObject({ spdx: 'BSD-3-Clause' });
  expect(await run()).toMatchObject({ spdx: 'BSD-3-Clause' });
  expect(readAgain).toHaveBeenCalledTimes(1);
  expect(fs.existsSync(path.join(slug, 'robot.xml'))).toBe(true);
});

it('keeps the build but does not publish it while the license can’t be read', async () => {
  readAgain.mockRejectedValue(new Error('no network'));
  expect(await run()).toMatchObject({ spdx: null, note: expect.stringMatching(/run robots:fetch again/) });
  expect(fs.existsSync(path.join(slug, 'robot.xml'))).toBe(true);
  expect(read()).toMatchObject({ entry: { license: { spdx: 'MIT' } } });
  expect(read().license).toBeUndefined();
});
