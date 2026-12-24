/** The catalog is read again every few seconds; a bad answer must not cost the library its robots. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const answer = (body: string, type = 'application/json', ok = true) => ({ ok, headers: { get: () => type }, json: async () => JSON.parse(body) });
const listing = (...ids: string[]) => answer(JSON.stringify({ robots: ids.map((id) => ({ id })) }));

const BAD: Record<string, () => unknown> = {
  'an error': () => answer('{"robots": []}', 'application/json', false),
  'a page in its place': () => answer('<!doctype html>', 'text/html'),
  'half a file': () => answer('{"robots": [{"id": "ur'),
  'another file': () => answer('{"message": "busy"}'),
  'no answer': () => Promise.reject(new TypeError('Failed to fetch')),
};

describe('the catalog', () => {
  const fetched = vi.fn();
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('fetch', fetched);
  });

  it.each(Object.keys(BAD))('stays as it was last known after %s', async (what) => {
    const { loadCatalog } = await import('@/app/robots/catalog');
    fetched.mockImplementationOnce(async () => BAD[what]());
    expect(await loadCatalog()).toBeNull();
    fetched.mockResolvedValueOnce(listing('ur5e', 'go2'));
    const known = await loadCatalog();
    fetched.mockImplementationOnce(async () => BAD[what]());
    expect(await loadCatalog()).toBe(known);
    fetched.mockResolvedValueOnce(listing('ur5e'));
    expect((await loadCatalog())!.robots.map((r) => r.id)).toEqual(['ur5e']);
  });
});
