/** Where the command finds its robots, and which of them it lists. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { libraryAt } from '../../../../scripts/stage/asked/library';

const root = mkdtempSync(path.join(tmpdir(), 'library-')), far = 'https://pack.example/robots/';
afterEach(() => {
  vi.unstubAllGlobals();
  rmSync(root, { recursive: true, force: true });
});

const list = (id: string) => JSON.stringify({ robots: [{ id }] });

describe('the list of robots', () => {
  it('is the one in this folder once robots have been fetched', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('asked')));
    mkdirSync(path.join(root, 'public', 'robots'), { recursive: true });
    writeFileSync(path.join(root, 'public', 'robots', 'index.json'), list('here'));
    expect((await libraryAt({ root, pack: far })()).robots).toEqual([{ id: 'here' }]);
  });

  it('is the published one before that, and asked for only once', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (address: string) => (asked.push(address), new Response(list('there'), { headers: { 'content-type': 'application/json' } })));
    const library = libraryAt({ root, pack: far });
    expect(asked).toEqual([]);
    expect((await Promise.all([library(), library()])).map((c) => c.robots[0].id)).toEqual(['there', 'there']);
    expect(asked).toEqual([`${far}index.json`]);
  });
});

it('says so when there is no list', async () => {
  vi.resetModules();
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
  const { libraryAt: anew } = await import('../../../../scripts/stage/asked/library');
  await expect(anew({ root, pack: far })()).rejects.toThrow(/^The list of robots can’t be read\. Check your connection/);
});
