/** A sorter that has been changed while it runs: what still has its place goes on from there, the rest is gone. */
import { boxOf } from '../../run/lay';
import { overlap } from '../../solids';
import { keep } from '../parts/ride';
import { emptyExit, laneOf, layThrown } from './exits';
import { type Going, carry } from './round';
import { beltOf, emptyWay } from './takes';

export function refit(g: Going): void {
  const { now, plan, goods } = g, { m } = now, { height } = now.it.set, longer = m.length !== plan.length, stays = new Set<string>();
  // On a loop of another length nothing is where it was getting on.
  if (longer) m.loads = Array.from({ length: plan.count }, (_, k) => m.loads[k] ?? null);
  m.length = plan.length;
  m.ways = Object.fromEntries(plan.ways.map(({ id }) => [id, m.ways[id] ?? emptyWay()]));
  m.exits = Object.fromEntries(plan.exits.map(({ id }) => [id, m.exits[id] ?? emptyExit()]));
  for (const load of m.loads) {
    if (!load) continue;
    if (load.getting && (longer || !m.ways[load.getting.way])) load.getting = null;
    stays.add(load.good);
  }
  for (const { rides } of [...Object.values(m.ways), ...Object.values(m.exits)]) for (const r of rides) stays.add(r.good);
  for (const { thrown } of Object.values(m.exits)) for (const o of thrown) stays.add(o.good);
  for (const good of goods.values()) if (!stays.has(good.id)) now.drop(good);
  for (const way of plan.ways) keep(now, m.ways[way.id].rides, beltOf(plan, way, height), { port: '', hold: true });
  for (const exit of plan.exits) {
    keep(now, m.exits[exit.id].rides, laneOf(exit, height), { port: exit.id, apart: true });
    layThrown(m.exits[exit.id], exit, height, goods);
  }
  carry(g, 0);
  if (!longer) return;
  // A carrier may have come to where something is just getting off.
  const off = Object.values(m.exits).flatMap((e) => e.thrown.map((o) => goods.get(o.good)!));
  m.loads.forEach((load, k) => {
    const good = load && goods.get(load.good);
    if (!good || !off.some((o) => overlap(boxOf(o, o.at), boxOf(good, good.at)) > 0)) return;
    now.drop(good);
    m.loads[k] = null;
  });
}
