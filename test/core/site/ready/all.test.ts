/** The ready-made stages, at work for a quarter of an hour, with somebody who stands in for their robots. */
import { describe, expect, it } from 'vitest';
import { problems } from '@/core/site/check/all';
import { stuck } from '@/core/site/check/stuck';
import { moved } from '@/core/site/edit/change';
import { READY, isUntouched, siteOf } from '@/core/site/ready/all';
import { Plant } from '@/core/site/run/plant';
import { readSite } from '@/core/site/saved';
import type { Site, Spot } from '@/core/site/types';
import { told } from '../../../support/site/checks';
import { wornOn } from '../../../support/site/holder';

/** The least that has gone out by then. */
const OUT: Record<string, number> = { cars: 9, parcels: 560, batteries: 14, machining: 36, packing: 58, sorting: 155, workshop: 27, storage: 115, finishing: 45, empty: 0 };
/** The largest takes 12 s on a fast computer with nothing else to do (ms). */
const LONG = 180_000;
/** Nobody on their way stands still for longer (s): people let each other pass, and doors open. */
const PATIENT = 20;

const robotsOn = ({ robots = [] }: Site) => new Map(robots.map(({ key, at }) => [key, { at, solids: [{ part: 'robot', shape: 'box' as const, at: { ...at, z: 0 }, size: [0.5, 0.5, 0.6] as [number, number, number] }] }]));

/** Who has a way to go and hasn't got on for so long. */
function* standing(plant: Plant): Generator<string[], never> {
  const last = new Map<string, { at: string; since: number }>();
  for (;;) {
    yield [...plant.layout.items].flatMap(([id, { kind }]) => {
      if (kind.group !== 'people') return [];
      const { at, walk, way = walk } = plant.memory(id) as { at: Spot; walk?: unknown; way?: unknown }, now = `${at.x.toFixed(3)} ${at.y.toFixed(3)} ${at.yaw.toFixed(2)}`, was = last.get(id);
      if (!way || was?.at !== now) last.set(id, { at: now, since: plant.time });
      return way && plant.time - last.get(id)!.since > PATIENT ? [`${id}: ${plant.says(id)?.text}`] : [];
    });
  }
}

describe.each(READY.map((r) => [r.id, r] as const))('the ready-made stage %s', (id, ready) => {
  it('has nothing wrong with it, nor after a quarter of an hour, and brings out parts all the time', () => {
    const site = siteOf(ready, id), plant = new Plant(site), stands = standing(plant), said = new Set<string>();
    const look = () => [...problems(plant.layout, robotsOn(site)), ...stuck(plant)].forEach((p) => said.add(told(plant.layout, p)));
    plant.team.wears = wornOn(site);
    look();
    plant.team.standsIn(() => {
      for (let t = 1; t <= 900; t++) {
        plant.advance(1);
        if (t % 5 === 0) stuck(plant).forEach((p) => said.add(told(plant.layout, p)));
        stands.next().value.forEach((s) => said.add(s));
      }
      look();
    });
    expect([...said]).toEqual([]);
    expect(plant.tally.went).toBeGreaterThanOrEqual(OUT[id]);
  }, LONG);

  it('is only itself for as long as nobody changes it', () => {
    const site = siteOf(ready, 'mine', 'Mine'), { items } = site, turned = { ...site, robots: site.robots!.slice(0, 2).map((r) => ({ ...r, entry: 'cad:ur5e', at: { ...r.at, yaw: r.at.yaw + Math.PI } })) };
    const away = moved(site, { [items.at(-1)!.id]: { ...items.at(-1)!.at, x: items.at(-1)!.at.x + 0.1 } }), beside = { ...site, robots: [{ key: 'main', at: { x: 0.123, y: 0, yaw: 0 } }] };
    expect([site, turned, readSite(JSON.parse(JSON.stringify(turned)))!, { ...site, robots: [] }].map(isUntouched)).toEqual([true, true, true, true]);
    expect([away, beside, { ...site, items: items.slice(1) }, { ...site, items: items.map((i, n) => (n ? i : { ...i, set: { ...i.set, height: 11 } })) }].map(isUntouched)).toEqual([false, false, false, false]);
  });
});

const machining = READY.find((r) => r.id === 'machining')!;

it('is still itself as an earlier version has saved it, with what reckoning leaves behind the last digit', () => {
  const site = siteOf(machining, 'mine'), items = site.items.map((i) => (i.at.x === -3.05 ? { ...i, at: { ...i.at, x: -3.0500000000000003 } } : i));
  expect([items.filter((i, n) => i !== site.items[n]).length, isUntouched({ ...site, items })]).toEqual([1, true]);
});

it('is another one once a robot there has another tool, but not as it was saved before robots had tools by their place', () => {
  const site = siteOf(machining, 'mine'), wearing = (tool: string): Site => ({ ...site, robots: site.robots!.map((r) => (r.set ? { ...r, set: { ...r.set, tool } } : r)) });
  expect(['parallel', 'magnet', 'none', ''].map((tool) => isUntouched(readSite(wearing(tool))!))).toEqual([true, false, false, true]);
});

it('has another robot for the same job where the library lacks one', () => {
  for (const ready of READY.filter((r) => r.seconds)) {
    const [first, second, half] = [() => true, () => false, (robot: string) => !ready.robots![0].entry!.startsWith(robot)].map((has) => siteOf(ready, 'mine', 'Mine', has)), jobsOf = ({ robots }: Site) => robots!.map(({ set: { stand: _, ...job } = {} }) => job), who = ({ robots }: Site) => robots!.map((r) => r.entry);
    expect(who(second)).not.toEqual(who(first));
    expect([jobsOf(second), half, isUntouched(second)]).toEqual([jobsOf(first), second, true]);
  }
});

it('offers stages by names and numbers of their own', () => {
  for (const all of [READY.map((r) => r.id), READY.map((r) => r.name), ...READY.map((r) => r.items.map((i) => i.id))]) expect(new Set(all).size).toBe(all.length);
  expect(READY.every((r) => r.places.length === 4)).toBe(true);
});
