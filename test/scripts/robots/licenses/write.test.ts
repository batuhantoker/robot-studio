/** The license texts beside a robot. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { writeLicense } from '../../../../scripts/robots/licenses/write.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'license-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

it('leaves a single text as it is upstream, down to the byte', () => {
  const file = path.join(dir, 'COPYING.txt'), bytes = Buffer.from([0xa9, 0x20, 0x4d, 0x0d, 0x0a]);
  fs.writeFileSync(file, bytes);
  const out = fs.mkdtempSync(path.join(dir, 'out-'));
  expect(writeLicense([{ label: 'docs/COPYING.txt', text: '', file }], out)).toBe('COPYING.txt');
  expect(fs.readFileSync(path.join(out, 'COPYING.txt'))).toEqual(bytes);
});

it('puts several into one LICENSE, each under the file it comes from', () => {
  const texts = [{ label: 'LICENSE', text: 'one', spdx: 'MIT' }, { label: 'meshes/LICENSE', text: 'two', spdx: 'CC-BY-4.0' }, { label: 'NOTICE', text: 'three' }];
  expect(writeLicense(texts, dir)).toBe('LICENSE');
  expect(fs.readFileSync(path.join(dir, 'LICENSE'), 'utf8')).toBe('one\n\n---- meshes/LICENSE (CC-BY-4.0) ----\n\ntwo\n\n---- NOTICE ----\n\nthree');
});

it('writes nothing where there is no text', () => {
  expect(writeLicense([], dir)).toBeNull();
});
