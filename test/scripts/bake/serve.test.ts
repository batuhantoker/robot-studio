/** Ready-made robots while developing: a page gets them although the castings have changed since the server began. */
import path from 'node:path';
import { expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { bakedAt } from '../../../scripts/bake/serve.mjs';

const at = (url: string): string | null => bakedAt(url, 'kept', 'bbbb');

it('gives the robot as it is baked now, whichever castings the page names', () => {
  for (const url of ['/aaaa/1kn3cb71s9o.bin', '/bbbb/1kn3cb71s9o.bin', '/aaaa/1kn3cb71s9o.bin?x=1']) expect(at(url)).toBe(path.join('kept', 'bbbb', '1kn3cb71s9o.bin'));
});

it('gives nothing else', () => {
  for (const url of ['', '/', '/aaaa/', '/aaaa/whole', '/aaaa/../secret.bin', '/aaaa/x.bin/..', '/1kn3cb71s9o.bin']) expect(at(url)).toBeNull();
});
