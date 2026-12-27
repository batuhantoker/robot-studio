/** A stage written down for people: what is read back is the same stage, and nothing in it is harder to read than it has to be. */
import { describe, expect, it } from 'vitest';
import { siteFrom } from '@/core/site/file/read';
import { fileOf, textOf } from '@/core/site/file/write';
import { GROUPS } from '@/core/site/kinds';
import { READY, siteOf } from '@/core/site/ready/all';
import { spot } from '@/core/site/ready/lay';
import { PLACE } from '@/core/site/robots/fields';
import type { Site } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

const back = (s: Site) => siteFrom(JSON.parse(textOf(fileOf(s))));

describe('a stage as a file', () => {
  it.each(READY.map((r) => [r.id, r] as const))('comes back as it was: %s', (_, ready) => {
    const all = siteOf(ready, 'x'), was = { ...all, robots: all.robots!.filter((r) => r.entry) }, { site: now, wrong } = back(was);
    expect(wrong).toEqual([]);
    expect(now.items.map(({ id, kind, set }) => ({ id, kind, set }))).toEqual(was.items.map(({ id, kind, set }) => ({ id, kind, set })));
    expect((now.robots ?? []).map(({ key, entry, set }) => ({ key, entry, set }))).toEqual(was.robots.map(({ key, entry, set }) => ({ key, entry, set })));
    const spots = ({ items, robots = [] }: Site) => [...items, ...robots].flatMap(({ at: { x, y, yaw } }) => [x, y, Math.cos(yaw), Math.sin(yaw)]);
    spots(now).forEach((v, i) => expect(v).toBeCloseTo(spots(was)[i], 9));
    // Whatever goes through a file once more stays what it is, so that a run can be repeated from it.
    expect(back(now).site).toEqual(now);
  });

  it('has a line for each thing and robot, and no digits that only come from reckoning', () => {
    const text = textOf(fileOf(site({ ...item('belt-1', 0.1 + 0.2, -1), at: { x: 0.1 + 0.2, y: -1, yaw: Math.PI / 2 }, set: { length: 3 }, name: 'To the "mill"' }, item('mill-1', 1.23456789012, 0))));
    expect(text.split('\n').slice(2, 5)).toEqual([
      '  "things": {',
      '    "belt-1": { "place": [0.3, -1, 90], "name": "To the \\"mill\\"", "length": 3 },',
      '    "mill-1": { "place": [1.23456789012, 0] }',
    ]);
  });

  it('names a robot by its plain id and its tool, one built from parts by its address, and leaves out places that are only kept', () => {
    const at = spot(1, 2, 90), robots = [
      { key: 'main', entry: 'cad:armor-ur10e&tool=suction', at, set: { stand: 0.5 } }, { key: 'r2', at }, { key: 'r3', entry: 'preset:scara', at }, { key: 'r4', entry: 'build=armor-husky.ur5e.suction&for=pick&name=A & B', at },
    ], file = fileOf({ ...site(), robots });
    expect(file.robots).toEqual({
      main: { robot: 'armor-ur10e', tool: 'suction', place: [1, 2, 90], stand: 0.5 }, r3: { robot: 'preset:scara', place: [1, 2, 90] }, r4: { robot: 'build=armor-husky.ur5e.suction&for=pick&name=A & B', place: [1, 2, 90] },
    });
    expect(back({ ...site(), robots }).site.robots!.map((r) => r.entry)).toEqual(robots.flatMap((r) => r.entry ?? []));
  });

  it('has room for the settings of every kind beside what is its own', () => {
    const all = [PLACE, ...GROUPS.flatMap((g) => g.kinds)].flatMap((k) => Object.keys(k.fields));
    expect(['place', 'name', 'path', 'robot', 'tool'].filter((k) => all.includes(k))).toEqual([]);
  });
});
