/** Writes src/core/build/parts/feet.json: how every arm stands on a deck and how far it reaches, measured on the robots of the library. */
import fs from 'node:fs';
import { it } from 'vitest';
import { type CatalogRobot, loadCatalog } from '@/app/library/catalog';
import type { Foot } from '@/core/build/parts/types';
import { applyTransform, invert } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { type Arm, balanceAt, flangeAt, loadArm } from './arm';
import { downOf } from './down';
import { type Stand, castOf, seatOf, standOf, turnsOf } from './foot';
import { compact, trouble } from './home';
import { farthest } from './reach';

const ROBOTS = (process.env.ROBOTS ?? 'public/robots').replace(/\/*$/, '/');
const OUT = 'src/core/build/parts/feet.json';
/** Pairs of arms, one that hangs in a frame of its own, and one with wheels of its own. */
const LEFT_OUT = new Set(['aloha', 'armor-abb-yumi', 'armor-epson-rs4-c351s', 'armor-jaka-k1', 'armor-kawasaki-duaro2', 'armor-openarm', 'google_robot']);

const read = (f: string) => JSON.parse(fs.readFileSync(`scripts/feet/${f}`, 'utf8'));
/** What the search in home.ts can't find, by joint name. */
const HOMES: Record<string, Record<string, number>> = read('homes.json');
const round = (v: number, digits = 3) => +v.toFixed(digits) + 0;

/** The joints that stand elsewhere than at the model's own home, by name. */
function moved({ s, whole }: Arm, q: number[]): Record<string, number> | undefined {
  const all = whole(q), names = s.joints.flatMap((j, k) => (Math.abs(all[k] - s.home[k]) > 1e-6 ? [[j.name, round(all[k])]] : []));
  return names.length ? Object.fromEntries(names) : undefined;
}

/** How far from the foot's upright axis a point of the arm's world is. */
const level = (foot: Stand, p: Vec3) => Math.hypot(...applyTransform(invert(foot.frame), p).slice(0, 2));

async function footOf(r: CatalogRobot): Promise<Foot> {
  const arm = await loadArm(r), given = HOMES[r.id];
  const first = arm.joints.map((j, k) => given?.[j.name] ?? arm.home[k]), stand = standOf(arm, first), { R } = stand.frame;
  const stretched = farthest(arm, [R[0], R[3], 0]), reach = level(stand, flangeAt(arm, stretched).p);
  const home = !given && trouble(arm, stand, reach, first) ? compact(arm, stand, reach) : first;
  const foot = standOf(arm, home), bad = trouble(arm, foot, reach, home);
  if (bad) throw new Error(`${r.id} can't stand like this: ${bad}`);

  const { body, pos, quat } = seatOf(arm, foot), [low, high] = [-1, 1].map((up) => flangeAt(arm, farthest(arm, [0, 0, up])));
  const [lowest, top] = [low, high].map(({ p }) => p[2] - foot.frame.p[2]), turns = turnsOf(arm, stretched);
  const out: Foot = {
    body, pos: pos.map((v) => round(v, 5)) as Foot['pos'], quat: quat.map((v) => round(v, 5)) as Foot['quat'],
    radius: round(foot.radius), shoulder: round(foot.shoulder), top: round(top), hangs: high.R[8] < 0 || undefined, reach: round(reach),
    lean: round(level(foot, balanceAt(arm, stretched))),
    cast: castOf(arm, foot, home).map((v) => round(v)) as Foot['cast'],
    turns: turns && [round(turns[0]), round(turns[1])],
    down: downOf({ arm, foot, reach }, lowest, top).map(([h, o]) => [round(h), round(o)]),
    home: moved(arm, home),
  };
  arm.s.dispose();
  return out;
}

it('writes the foot of every arm', async () => {
  globalThis.fetch = (async (u: string) => {
    const p = ROBOTS + String(u).replace(/^.*?robots\//, '').split('?')[0];
    return new Response(fs.readFileSync(p), { headers: { 'content-type': p.endsWith('.json') ? 'application/json' : 'application/octet-stream' } });
  }) as typeof fetch;
  const only = process.env.ONLY?.split(',');
  const arms = (await loadCatalog())!.robots.filter((r) => (r.category ?? 'arm') === 'arm' && !LEFT_OUT.has(r.id));
  const table: Record<string, Foot> = only ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  for (const r of arms) if (!only || only.includes(r.id)) table[r.id] = await footOf(r);
  fs.writeFileSync(OUT, `{\n${arms.filter(({ id }) => table[id]).map(({ id }) => `  ${JSON.stringify(id)}: ${JSON.stringify(table[id])}`).join(',\n')}\n}\n`);
});
