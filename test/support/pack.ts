/** The robots in public/robots: fetched locally, never committed, so tests that need them only run where the pack is. */
import { existsSync, readFileSync } from 'node:fs';
import type { CatalogRobot } from '@/app/library/catalog';

const ROOT = 'public/robots/';
export const pack = existsSync(`${ROOT}index.json`);
export const robots: CatalogRobot[] = pack ? JSON.parse(readFileSync(`${ROOT}index.json`, 'utf8')).robots : [];

export function fetchFromPack(): void {
  globalThis.fetch = (async (u: string) => new Response(readFileSync(ROOT + String(u).replace(/^.*?robots\//, '')))) as typeof fetch;
}
