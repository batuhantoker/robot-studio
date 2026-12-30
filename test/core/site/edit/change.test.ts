import { describe, expect, it } from 'vitest';
import { added, called, changed, moved, newId, without } from '@/core/site/edit/change';
import { begin, did, redone, undone } from '@/core/site/edit/history';
import { flat } from '@/core/site/frames';
import type { Kind } from '@/core/site/kind';
import { kindOf } from '@/core/site/kinds';
import type { Site } from '@/core/site/types';

const empty: Site = { id: 's', name: 'Test', items: [] };
const belt = kindOf('belt')!;

describe('changes to a site', () => {
  it('add an item with only what differs, and leave the old site alone', () => {
    const [site, id] = added(empty, belt, flat(1, 2), { length: 3, width: 0.6 });
    expect([id, empty.items.length]).toEqual(['belt-1', 0]);
    expect(site.items).toEqual([{ id: 'belt-1', kind: 'belt', at: { x: 1, y: 2, yaw: 0 }, set: { length: 3 } }]);
  });

  it('never give a number twice while the highest is there', () => {
    let site = empty;
    for (let i = 0; i < 3; i++) [site] = added(site, belt, flat());
    expect(newId(without(site, ['belt-2']), 'belt')).toBe('belt-4');
  });

  it('move items and robots alike, and always leave one robot', () => {
    const robots = [{ key: 'main', entry: 'cad:a', at: flat() }, { key: 'r2', entry: 'cad:b', at: flat(1) }], [site] = added({ ...empty, robots }, belt, flat());
    const now = moved(site, { 'belt-1': flat(2), r2: flat(3), gone: flat(4) });
    expect([now.items[0].at.x, now.robots!.map((r) => r.at.x)]).toEqual([2, [0, 3]]);
    expect(without(now, ['main', 'belt-1'])).toMatchObject({ items: [], robots: [{ key: 'r2' }] });
    expect(without(now, ['main', 'r2']).robots!.map((r) => r.key)).toEqual(['main']);
  });

  it('give a robot its job and its stand, with only what differs, and take away what is gone', () => {
    let site: Site = { ...empty, robots: [{ key: 'main', entry: 'cad:a', at: flat() }, { key: 'r2', at: flat(1) }] };
    for (let i = 0; i < 2; i++) [site] = added(site, belt, flat(i));
    const works = changed(changed(site, 'main', { set: { from: 'belt-1', to: 'belt-2' } }), 'main', { set: { stand: 0.4 } });
    expect(works.robots).toEqual([{ key: 'main', entry: 'cad:a', at: flat(), set: { from: 'belt-1', to: 'belt-2', stand: 0.4 } }, { key: 'r2', at: flat(1) }]);
    expect(without(works, ['belt-2']).robots![0].set).toEqual({ from: 'belt-1', stand: 0.4 });
    expect('set' in without(changed(works, 'main', { set: { stand: 0 } }), ['belt-1', 'belt-2']).robots![0]).toBe(false);
  });

  it('change one setting, and forget it again once it is how the belt comes', () => {
    const [site, id] = added(empty, belt, flat());
    const longer = changed(site, id, { set: { length: 4 } });
    expect(longer.items[0].set).toEqual({ length: 4 });
    expect(changed(longer, id, { set: { length: 2 } }).items[0].set).toEqual({});
  });

  it('give a new one a look that isn’t there yet, and start again once all are', () => {
    const kind: Kind = { ...belt, id: 'person', fields: { look: { type: 'number', label: 'Look', min: 1, max: 3, step: 1, start: 1, unit: '' } } };
    let site = empty;
    for (let i = 0; i < 4; i++) [site] = added(site, kind, flat());
    expect(site.items.map((i) => i.set.look ?? 1)).toEqual([1, 2, 3, 1]);
    [site] = added({ ...site, items: [site.items[0], site.items[2]] }, kind, flat());
    expect(site.items[2].set.look).toBe(2);
    expect(added(empty, kind, flat(), { look: 3 })[0].items[0].set).toEqual({ look: 3 });
  });

  it('make a new thing of a line for what is built there, as long as that is one thing', () => {
    const [station, hangers] = ['station', 'hangers'].map((id) => kindOf(id)!), [one] = added(empty, station, flat(), { product: 'cabinet' }), [two] = added(one, hangers, flat(9)), [other] = added(two, station, flat(20), { product: 'car' });
    expect([two.items.map((i) => i.set), added(two, belt, flat(5))[0].items[2].set]).toEqual([[{ product: 'cabinet' }, { product: 'cabinet' }], {}]);
    expect([added(empty, station, flat())[0].items[0].set, other.items[2].set, added(other, station, flat(30))[0].items[3].set]).toEqual([{}, {}, {}]);
  });

  it('name an item, and number those without a name, which keep their number', () => {
    let site = empty;
    for (let i = 0; i < 3; i++) [site] = added(site, belt, flat());
    site = changed(site, 'belt-2', { name: ' Main line ' });
    expect(site.items.map(called)).toEqual(['Belt', 'Main line', 'Belt 3']);
    expect(without(site, ['belt-1']).items.map(called)).toEqual(['Main line', 'Belt 3']);
    expect('name' in changed(site, 'belt-2', { name: '' }).items[1]).toBe(false);
  });
});

describe('undo', () => {
  it('goes back and forth, and forgets what was ahead after a new change', () => {
    const [a] = added(empty, belt, flat()), [b] = added(a, belt, flat(2));
    const h = did(did(begin(empty), a), b), back = undone(undone(h)!)!;
    expect(back.now).toBe(empty);
    expect(undone(back)).toBeNull();
    expect(redone(back)!.now).toBe(a);
    expect(redone(did(back, b))).toBeNull();
    expect(did(h, b)).toBe(h);
  });
});
