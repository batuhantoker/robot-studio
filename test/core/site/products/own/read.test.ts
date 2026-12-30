/** Products that somebody has written down: a sentence for everything that can't be. */
import { describe, expect, it } from 'vitest';
import { products } from '@/core/site/products/all';
import { idOf, isOwn, slugOf } from '@/core/site/products/own/id';
import { MOST, ownFrom } from '@/core/site/products/own/read';
import { buildable } from '../../../../support/site/made';

const read = (raw: unknown) => ownFrom(raw, products(), 'box'), body = { size: [1, 1, 1], at: [0, 0, 0], mass: 9 }, door = { size: [0.02, 1, 1], at: [0.51, 0, 0], mass: 3 };
const made = (more: object = {}, parts: object = { body, door }) => ({ name: 'Box', parts, ...more }), part = (its: object) => made({}, { body: { ...body, ...its } });

describe('a product that somebody wrote', () => {
  it.each<[string, unknown, string]>([
    ['is a number', 3, 'box is written down as { "like": "car", "size": [4.4, 1.9, 1.6] }, or as { "name": …, "parts": { … } }.'],
    ['says nothing of itself', {}, 'box is written down as { "like": "car", "size": [4.4, 1.9, 1.6] }, or as { "name": …, "parts": { … } }.'],
    ['is like nothing there is', { like: 'bike' }, `box: like is ${buildable()}, not “bike”.`],
    ['is too long', { like: 'car', size: [9, 1.9, 1.6] }, 'box can’t be 9 × 1.9 × 1.6 m. One like car goes from 3.05 × 1.3 × 1 m to 5.9 × 2.4 × 1.95 m.'],
    ['has half a size', { like: 'car', size: [4, 2] }, 'box: size is three numbers in metres above 0, as in [0.6, 0.05, 1.7], not [4,2].'],
    ['has a color nobody has', { like: 'car', colors: ['pink'] }, 'box: colors is a list of blue, red, white, green, yellow, graphite or gray, not ["pink"].'],
    ['mistypes something', { like: 'car', lenght: 4 }, 'box has no “lenght”. It has like, name, one, many, size and colors.'],
    ['has no name', { parts: { body } }, 'box needs name, which is a text of up to 40 letters.'],
    ['has no parts', made({}, {}), 'box: parts is 1 to 40 of them by name, as in { "door": { "size": [0.6, 0.05, 1.7], "at": [0, 0.3, 0], "mass": 12 } }.'],
    ['has a part without a mass', part({ mass: undefined }), 'box: body needs mass, which goes from 0.001 to 2000 kg.'],
    ['has a part that is a word', made({}, { body, door: 'oak' }), 'box: door is written down as { "size": [0.6, 0.05, 1.7], "at": [0, 0.3, 0], "mass": 12 }.'],
    ['calls a part like nothing can be called', made({}, { Body: body }), 'box: “Body” can’t be the name of a part. It is small letters, numbers and dashes, as in side-wall.'],
    ['calls a part like what is done to all', made({}, { painted: body }), 'box: “painted” can’t be the name of a part. It is small letters, numbers and dashes, as in side-wall, and this one has a meaning of its own.'],
    ['has a shape of two sorts', part({ shapes: [{ box: [1, 1, 1], drum: [1, 1] }] }), 'box: body: shape 1 is one of these: box, frame, tray or drum.'],
    ['has a shape that sticks out', part({ shapes: [{ box: [1, 1, 1.2] }] }), 'box: body has shapes that stick out of its size by 0.2 m.'],
    ['is larger than anything lines can carry', part({ size: [1, 1, 3] }), 'box is 1 × 1 × 3 m. It can be up to 6 × 2.4 × 2.4 m.'],
    ['is wanted larger than that', made({ size: [7, 1, 1] }), 'box can’t be 7 × 1 × 1 m. It can be up to 6 × 2.4 × 2.4 m.'],
    ['welds what isn’t there', made({ welds: [{ part: 'lid', to: 'body', edges: ['left'] }] }), 'box: welds names “lid”, which isn’t one of its parts.'],
    ['leaves out a step', made({ steps: ['body', 'checked'] }), 'box: steps leaves out door.'],
    ['has a step twice', made({ steps: ['body', 'door', 'body'] }), 'box: steps has body more than once.'],
    ['has a step nobody knows', made({ steps: ['body', 'door', 'dried'] }), 'box: steps names “dried”, which isn’t one of its parts, welded, primed, painted or checked.'],
    ['is painted before it is primed', made({ steps: ['body', 'door', 'painted', 'primed'] }), 'box: steps has painted and primed in this order. It goes primed and painted.'],
    ['is welded too early', made({ welds: [{ part: 'door', to: 'body', edges: ['left'] }], steps: ['body', 'welded', 'door'] }), 'box: steps has welded before door, which is to be welded.'],
    ['has a step before what that shuts in', made({ steps: ['body', 'lid', 'door'] }, { body, lid: { size: [0.02, 1, 1], at: [0.54, 0, 0], mass: 1 }, door }), 'box: steps has lid before door, which it shuts in.'],
    ['waits for what comes later', made({ steps: ['body', 'door'] }, { body: { ...body, after: ['door'] }, door }), 'box: body goes on after door, which comes later.'],
    ['has sets that are no lists', made({ sets: { doors: 'door' } }), 'box: sets is up to 20 lists of parts by a name, as in { "front-modules": ["module-1", "module-2"] }, not {"doors":"door"}.'],
    ['calls a set like a part', made({ sets: { door: ['door'] } }), 'box: a set can’t be called door, as one of its parts is.'],
    ['calls a set like all on one side', made({ sets: { left: ['door'] } }), 'box: “left” can’t be the name of a set. It is small letters, numbers and dashes, as in front-modules, and this one has a meaning of its own.'],
    ['has a set with a part nobody knows', made({ sets: { doors: ['door', 'door-2'] } }), 'box: doors names “door-2”, which isn’t one of its parts.'],
    ['has a part twice in a set', made({ sets: { doors: ['door', 'door'] } }), 'box: doors has door more than once.'],
    ['has the first part in a set', made({ sets: { all: ['body', 'door'] } }), 'box: all has body, which is there from the start.'],
  ])('is told when it %s', (_, raw, wrong) => {
    expect(read(raw)).toEqual({ data: null, wrong: [wrong] });
  });

  it('hears of all mistakes at once', () => {
    expect(read({ like: 'car', name: '', one: 5, size: 3 }).wrong).toHaveLength(3);
    const parts = Object.fromEntries(Array.from({ length: MOST.parts + 1 }, (_, i) => [`p${i}`, body]));
    expect(read(made({}, parts)).wrong).toHaveLength(1);
    const sets = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`set-${i}`, ['door']]));
    expect([MOST.sets, MOST.sets + 1].map((n) => read(made({ sets: sets(n) })).wrong.length)).toEqual([0, 1]);
  });

  it('is written down the same way, in whatever order somebody wrote it', () => {
    const one = read({ size: [4.5, 1.9, 1.6], name: 'SUV', like: 'car' }).data!, other = read({ like: 'car', name: 'SUV', size: [4.5, 1.9, 1.6] }).data!;
    expect(JSON.stringify(one)).toBe(JSON.stringify(other));
    const all = made({ welds: [{ edges: ['left'], to: 'body', part: 'door' }], one: 'crate' });
    expect(read(all)).toEqual({ data: all, wrong: [] });
  });
});

describe('what it goes by', () => {
  it('says what it is called, and is another one with every change', () => {
    const suv = { like: 'car', name: 'My SUV, 2nd' }, ids = [suv, { ...suv, size: [4.5, 1.9, 1.6] as const }, { ...suv, size: [4.5, 1.9, 1.7] as const }, { ...suv, name: 'My SUV' }].map((d) => idOf(d as typeof suv));
    expect(new Set(ids).size).toBe(4);
    expect(ids.every((id) => /^my-suv(-2nd)?~[a-z0-9]{6,11}$/.test(id) && isOwn(id))).toBe(true);
    expect(idOf({ ...suv })).toBe(ids[0]);
    expect(products().some((p) => isOwn(p.id))).toBe(false);
    expect([slugOf({ like: 'car' }), slugOf({ like: 'car', name: '部品' }), slugOf({ like: 'car', name: 'x'.repeat(40) })]).toEqual(['car', 'product', 'x'.repeat(24)]);
  });
});
