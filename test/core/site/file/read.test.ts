/** A stage that somebody wrote: a sentence for everything that can't be, and what a file changes of the one it starts from. */
import { describe, expect, it } from 'vitest';
import { misshapen, over, siteFrom } from '@/core/site/file/read';
import type { SiteFile } from '@/core/site/file/write';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { buildable } from '../../../support/site/made';

const here = { place: [0, 0] as const }, belt = (its: object) => ({ things: { 'belt-1': { ...here, ...its } } });

describe('a stage that somebody wrote', () => {
  it.each<[string, unknown, string]>([
    ['is a list', [], 'A stage is written down as { "things": { … }, "robots": { … } }.'],
    ['has a number for its name', { name: 7 }, '“name” is a text, not 7.'],
    ['starts from something without a name', { stage: null }, '“stage” is a text, not null.'],
    ['has its things in a list', { things: [] }, '“things” is a list of them by name: { "belt-1": { "place": [0, 0] } }.'],
    ['has something that no stage has', { items: {} }, 'A stage has no “items”. It has name, stage, minutes, products, builds, goods, things and robots.'],
    ['names a thing in another way', { things: { Belt: here } }, '“Belt” can’t be the name of a thing. It is its kind and a number, as in belt-1.'],
    ['names a kind that isn’t there', { things: { 'conveyor-1': here } }, 'conveyor-1: there is no kind of thing called “conveyor”.'],
    ['names something every object has', { things: { 'constructor-1': here } }, 'constructor-1: there is no kind of thing called “constructor”.'],
    ['takes away what isn’t there', { things: { 'belt-1': null } }, 'belt-1 can’t be taken away, as it isn’t there.'],
    ['has only a number for a thing', { things: { 'belt-1': 5 } }, 'belt-1 needs a place, as in "place": [x, y] or [x, y, turn], in metres and degrees.'],
    ['has no place', { things: { 'belt-1': {} } }, 'belt-1 needs a place, as in "place": [x, y] or [x, y, turn], in metres and degrees.'],
    ['has half a place', belt({ place: [1] }), 'belt-1 needs a place, as in "place": [x, y] or [x, y, turn], in metres and degrees, not [1].'],
    ['has a place that is too far', belt({ place: [1, 501] }), 'belt-1 needs a place, as in "place": [x, y] or [x, y, turn], in metres and degrees, not [1,501].'],
    ['has another name than a text', belt({ name: 5 }), 'belt-1: name is a text, not 5.'],
    ['mistypes a setting', belt({ lenght: 3 }), 'belt-1 has no setting “lenght”. It has place, name, length, width, height, speed and hold.'],
    ['goes over a limit', belt({ length: 30 }), 'belt-1: length goes from 0.5 to 12 m, not 30.'],
    ['is off a step', { things: { 'mill-1': { ...here, cycle: 17 } } }, 'mill-1: cycle goes from 15 to 600 s in steps of 5, not 17.'],
    ['has a number for a switch', belt({ hold: 1 }), 'belt-1: hold is true or false, not 1.'],
    ['has a choice there isn’t', { things: { 'infeed-1': { ...here, what: 'cartons' } } }, 'infeed-1: what is carton, box, tote, blank, bar or parcel, not “cartons”.'],
    ['has a part of something else', { things: { 'hangers-1': { ...here, product: 'cabinet', brings: 'bonnet' } } }, 'hangers-1: brings is right, plate, back, door, wall-left or wall-right, not “bonnet”.'],
    ['gives corners to something straight', belt({ path: [[0, 0], [1, 1]] }), 'belt-1 has no setting “path”. It has place, name, length, width, height, speed and hold.'],
    ['has one corner', { things: { 'lane-1': { ...here, path: [[0, 0]] } } }, 'lane-1: path is a list of corners, as in [[0, 0], [2, 0]].'],
    ['sends somebody nowhere', { things: { 'operator-1': { ...here, from: 'belt-9' } } }, 'operator-1: from names “belt-9”, which isn’t there.'],
    ['lets somebody work at a belt', { things: { 'belt-1': here, 'operator-1': { ...here, at: 'belt-1' } } }, 'operator-1: at can’t be belt-1.'],
    ['has only a name for a robot', { robots: { main: 'UR15' } }, 'main needs a robot, as in "robot": "armor-ur5e".'],
    ['has no robot', { robots: { main: here } }, 'main needs a robot, as in "robot": "armor-ur5e".'],
    ['names a robot’s place in another way', { robots: { R2: { ...here, robot: 'ur5e' } } }, '“R2” can’t be the name of a robot’s place. It is a few small letters and a number, as in r2.'],
    ['gives a robot two tools', { robots: { main: { ...here, robot: 'build=a.b.suction', tool: 'suction' } } }, 'main: a robot built from parts has its tool in "robot", so it takes no "tool".'],
    ['lifts a robot too high', { robots: { main: { ...here, robot: 'ur5e', stand: 3 } } }, 'main: stand goes from 0 to 1.2 m, not 3.'],
    ['has more robots than a stage holds', { robots: Object.fromEntries(Array.from({ length: 17 }, (_, n) => [`r${n + 1}`, { ...here, robot: 'ur5e' }])) }, 'A stage holds up to 16 robots, not 17.'],
    ['has more than a stage holds', { things: Object.fromEntries(Array.from({ length: 401 }, (_, i) => [`bollard-${i + 1}`, here])) }, 'A stage holds up to 400 things, and 1000 m of paths.'],
  ])('is told when it %s', (_, file, wrong) => {
    expect(siteFrom(file).wrong).toEqual([wrong]);
  });

  it('hears of all mistakes at once', () => {
    expect(siteFrom({ things: { 'hall-1': here, 'hall-2': { ...here, lenght: 1 } }, robots: { main: { ...here, robot: 'ur5e', tool: 'hand' } } }).wrong).toEqual([
      'hall-1: a stage has one hall at most.', 'hall-2: a stage has one hall at most.', expect.stringMatching(/^hall-2 has no setting “lenght”/), expect.stringMatching(/^main: tool is none, parallel, .* or flange, not “hand”\.$/),
    ]);
  });

  it('can leave out how something is turned, and write a choice as a number', () => {
    const { site, wrong } = siteFrom({ name: 'Mine', things: { 'curve-1': { place: [1, 2], angle: 90 }, 'curve-2': { place: [1, 5, -90], angle: '45' } }, robots: { main: { place: [0, 0], robot: 'ur5e', tool: 'suction', from: '' } } });
    expect(wrong).toEqual([]);
    expect([site.name, site.items.map(({ id, at, set }) => [id, at.yaw, set.angle ?? '90'])]).toEqual(['Mine', [['curve-1', 0, '90'], ['curve-2', -Math.PI / 2, '45']]]);
    expect(site.robots).toEqual([{ key: 'main', entry: 'cad:ur5e', at: { x: 0, y: 0, yaw: 0 }, set: { tool: 'suction' } }]);
  });
});

describe('a file on top of another', () => {
  const base: SiteFile = {
    name: 'Line', minutes: 20, things: { 'belt-1': { place: [0, 0], length: 3, speed: 0.2 }, 'mill-1': { place: [3, 0] } },
    robots: { main: { robot: 'armor-ur10e', tool: 'parallel', place: [1, 1], from: 'belt-1', stand: 0.5 } },
  };

  it('changes only what it says, adds what is new, and takes away what is null', () => {
    const all = over(base, { stage: 'line.json', things: { 'belt-1': { speed: 0.5 }, 'mill-1': null, 'belt-2': { place: [9, 9] } }, robots: { main: null } });
    expect(all).toEqual({ name: 'Line', minutes: 20, things: { 'belt-1': { place: [0, 0], length: 3, speed: 0.5 }, 'belt-2': { place: [9, 9] } }, robots: {} });
    expect(over(base, { name: 'Other', minutes: 60 })).toMatchObject({ name: 'Other', minutes: 60, things: base.things, robots: base.robots });
  });

  it('keeps what it takes away without need, so that a slip of the pen is told', () => {
    expect(siteFrom(over(base, { things: { 'mil-1': null } })).wrong).toEqual(['mil-1 can’t be taken away, as it isn’t there.']);
  });

  it('can be seen to be wrong as a whole before it goes over anything', () => {
    expect(misshapen({ stage: 'packing', things: { 'belt-1': { speed: 1 } }, minutes: 20 })).toEqual([]);
    expect(misshapen({ things: 5, robots: 'UR15', robot: 'UR15' }).length).toBe(3);
  });

  it('gives another robot the place, the job and the tool of the first, but not to one that has its own', () => {
    expect(over(base, { robots: { main: { robot: 'ur5e' } } }).robots!.main).toEqual({ ...base.robots!.main, robot: 'ur5e' });
    const { tool: _, ...job } = base.robots!.main!, built = 'http://localhost:5173/?build=armor-husky.ur5e.suction';
    expect(over(base, { robots: { main: { robot: built } } }).robots!.main).toEqual({ ...job, robot: built });
  });
});

describe('products that somebody wrote', () => {
  const suv = { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] } satisfies OwnData, line = { 'station-1': { ...here }, 'hangers-1': { place: [0, 9] as const, product: 'cabinet' } };

  it('are built by all that say so, or by the whole stage', () => {
    const { site: { items, products }, wrong } = siteFrom({ products: { suv }, builds: 'suv', things: line });
    expect([wrong, products, items.map((i) => i.set.product)]).toEqual([[], { [idOf(suv)]: suv }, [idOf(suv), 'cabinet']]);
    expect(siteFrom({ products: { suv }, things: line }).site.items.map((i) => i.set.product)).toEqual([undefined, 'cabinet']);
  });

  it.each<[string, object, string[]]>([
    ['they are no list', { products: [suv] }, ['“products” is a list of them by name: { "suv": { "like": "car", "size": [4.4, 1.9, 1.6] } }.']],
    ['one is called like a ready-made one', { products: { car: suv } }, ['products: car is there already. Give yours another name.']],
    ['one has a name that can’t be', { products: { 'My SUV': suv } }, ['products: “My SUV” can’t be the name of one. It is small letters, numbers and dashes, as in big-fridge.']],
    ['there are too many', { products: Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`car-${i}`, suv])) }, ['A stage holds up to 12 products, not 13.']],
    ['nobody knows what is built', { builds: 'bike' }, [`builds is ${buildable()}, not “bike”.`]],
    ['a thing builds what isn’t there', { products: { suv }, things: { 'station-1': { ...here, product: 'van' } } }, [`station-1: product is ${buildable('suv')}, not “van”.`]],
    ['a thing that builds nothing is told what', { things: { 'belt-1': { ...here, product: 'car' } } }, ['belt-1 has no setting “product”. It has place, name, length, width, height, speed and hold.']],
    // Only the mistake itself is told, and not everything that hangs on it.
    ['one of them is wrong', { products: { suv: { ...suv, like: 'bike' } }, builds: 'suv', things: { 'station-1': { ...here, product: 'suv' } } }, [`suv: like is ${buildable()}, not “bike”.`]],
  ])('are told when %s', (_, raw, wrong) => {
    expect(siteFrom(raw).wrong).toEqual(wrong);
  });

  it('take the place of what a stage builds, as far on as that was', () => {
    const base: SiteFile = { products: { van: { ...suv, name: 'Van' } }, things: { 'station-1': { ...here, first: 'welded' }, 'hangers-1': { place: [9, 9], brings: 'doors-left' } } }, all = over(base, { products: { suv }, builds: 'suv' });
    expect([all.products, all.builds, all.things]).toEqual([{ van: { ...suv, name: 'Van' }, suv }, 'suv', { 'station-1': { ...here, first: 'welded' }, 'hangers-1': { place: [9, 9], brings: 'doors-left' } }]);
    const { site: { items }, wrong } = siteFrom(over(base, { builds: 'cabinet' }));
    expect([wrong, items.map((i) => i.set)]).toEqual([[], [{ product: 'cabinet', first: 'welded' }, { product: 'cabinet' }]]);
  });
});
