/** Where the command finds its robots, and which of them it lists. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { pack, robots } from '../../support/pack';
import { armsIn, called, libraryAt } from '../../../scripts/stage/library';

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
  const { libraryAt: anew } = await import('../../../scripts/stage/library');
  await expect(anew({ root, pack: far })()).rejects.toThrow(/^The list of robots can’t be read\. Check your connection/);
});

describe('the arms', () => {
  it('are found by any words of their name or id', () => {
    const all = [{ id: 'armor-ur5e', title: 'Universal Robots UR5e' }, { id: 'armor-kuka-kr16', title: 'KUKA KR 16-2' }];
    expect([['ur5E'], ['KR', '16'], ['robots', 'armor'], ['kuka', 'ur5e'], []].map((words) => called(all, words).length)).toEqual([1, 1, 1, 0, 2]);
  });

  it.skipIf(!pack)('are those that take a tool, by name', () => {
    const arms = armsIn({ robots } as Catalog), names = arms.map((a) => a.title);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(arms.find((a) => a.id === 'armor-ur10e')).toMatchObject({ title: 'Universal Robots UR10e', payload: 12.5 });
    expect(arms.some((a) => a.id === 'armor-husky' || a.id === 'armor-spot')).toBe(false);
  });
});
