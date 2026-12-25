/** Writes src/core/build/parts/decks.json: where an arm can stand on every mobile base, measured on the robots of the library. */
import fs from 'node:fs';
import { expect, it } from 'vitest';
import { loadCatalog } from '@/app/library/catalog';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
import type { Deck } from '@/core/build/parts/types';
import { deckOf, overrides } from './measure';

const ROBOTS = (process.env.ROBOTS ?? 'public/robots').replace(/\/*$/, '/');
const OUT = 'src/core/build/parts/decks.json';
const BASES = [
  'armor-husky', 'armor-rb-robout', 'armor-ridgeback', 'armor-husky-a300', 'armor-mir250', 'armor-irobot-create3', 'armor-kobuki', 'armor-turtlebot3-burger', 'armor-axioma-robot',
  'armor-yuhesen-fr-mini', 'armor-tadeo-ecar', 'armor-bb25', 'google_barkour_vb', 'armor-anymal', 'armor-spot', 'armor-unitree-a1', 'armor-unitree-aliengo',
  'armor-unitree-b1', 'armor-unitree-b2', 'armor-unitree-go1', 'armor-unitree-go2', 'armor-unitree-go2w', 'armor-deeprobotics-lite3',
  'armor-deeprobotics-m20', 'armor-deeprobotics-s10', 'armor-deeprobotics-x30',
];

it('writes the deck of every base', async () => {
  globalThis.fetch = (async (u: string) => {
    const p = ROBOTS + String(u).replace(/^.*?robots\//, '').split('?')[0];
    return new Response(fs.readFileSync(p), { headers: { 'content-type': p.endsWith('.json') ? 'application/json' : 'application/octet-stream' } });
  }) as typeof fetch;
  const { robots } = (await loadCatalog())!;
  const table: Record<string, Deck> = {}, bare: string[] = [];
  for (const id of BASES.filter((b) => !overrides[b]?.skip)) {
    const s = await sessionFromCatalog(robots.find((r) => r.id === id)!, undefined, null);
    const deck = deckOf(s);
    s.dispose();
    if (deck) table[id] = deck;
    else bare.push(id);
  }
  expect(bare, 'no free, level top: correct it in overrides.json, or skip it there').toEqual([]);
  fs.writeFileSync(OUT, `{\n${Object.entries(table).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
});
