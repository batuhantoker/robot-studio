import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { callerOf } from '../../../../../scripts/robots/armor/resolve/caller.mjs';

const checkout = fs.mkdtempSync(path.join(os.tmpdir(), 'caller-'));
afterAll(() => fs.rmSync(checkout, { recursive: true, force: true }));

it('calls the macros of a description from a file beside them', () => {
  fs.mkdirSync(path.join(checkout, 'urdf', 'r100'), { recursive: true });
  const file = callerOf({ slug: 'ridgeback', xacro: 'urdf/r100/r100.urdf.xacro', include: ['urdf/common.urdf.xacro'], call: '<xacro:r100/>' }, checkout);
  expect(path.dirname(file)).toBe(path.join(checkout, 'urdf', 'r100'));
  const text = fs.readFileSync(file, 'utf8');
  const order = ['urdf/common.urdf.xacro', 'urdf/r100/r100.urdf.xacro'].map((f) => text.indexOf(`<xacro:include filename="${path.join(checkout, f)}"/>`));
  expect(order[0]).toBeGreaterThan(0);
  expect(order[1]).toBeGreaterThan(order[0]);
  expect(text.indexOf('<xacro:r100/>')).toBeGreaterThan(order[1]);
});
