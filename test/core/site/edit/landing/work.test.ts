import { describe, expect, it } from 'vitest';
import { flat, out } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import type { Site } from '@/core/site/types';
import { arm, click, clicks } from '../../../../support/site/clicks';
import { item, ownGood, site } from '../../../../support/site/made';

const of = (s: Site, id: string) => s.items.find((i) => i.id === id)!;
const work = (s: Site, id: string) => { const { look: _, ...set } = of(s, id).set; return set; };
/** The place where the first one works at a thing. */
const placeAt = (s: Site, id: string) => { const p = layout(s).items.get(id)!, { x, y, yaw } = out(p.item.at, p.kind.stands!(p.it)[0]); return { x: expect.closeTo(x, 9), y: expect.closeTo(y, 9), yaw: expect.closeTo(yaw, 9) }; };

describe('an operator', () => {
  const mills = site(item('mill-1', 0, 0), item('mill-2', 6, 0), item('bench-1', -4, 0));

  it('works at the machine that is selected, else at the nearest one nobody works at, else at a bench', () => {
    const one = click(mills, 'operator', { picked: ['mill-2'] }).site;
    expect([of(one, 'operator-1').set.at, of(one, 'operator-1').at]).toEqual(['mill-2', placeAt(one, 'mill-2')]);
    const { site: all } = clicks(['operator', 'operator', 'operator'], { view: flat(-9, 0) }, mills);
    expect(['operator-1', 'operator-2', 'operator-3'].map((id) => of(all, id).set.at)).toEqual(['mill-1', 'mill-2', 'bench-1']);
  });

  it('would rather work at a machine that is loaded by hand than at one on a line', () => {
    const { site: line } = clicks(['infeed', 'belt', 'inspection', 'belt', 'outfeed']), mill = { ...line, items: [...line.items, item('mill-1', 0, 9)] };
    expect(work(click(line, 'operator').site, 'operator-1')).toEqual({ at: 'inspection-1' });
    expect(work(click(mill, 'operator').site, 'operator-1').at).toBe('mill-1');
  });

  it('stands beside a place that is taken, and on free floor where there is nothing to do', () => {
    const two = clicks(['mill-1', 'operator', 'mill-1', 'operator'], {}, site(item('mill-1'))).site, [a, b] = two.items.slice(1).map((i) => i.at);
    expect(of(two, 'operator-2').set.at).toBe('mill-1');
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.5);
    const idle = click(site(), 'operator', { robots: arm() }).site;
    expect([work(idle, 'operator-1'), Math.hypot(of(idle, 'operator-1').at.x, of(idle, 'operator-1').at.y) > 0.5]).toEqual([{}, true]);
  });

  it('takes from a free end close by and brings to another, but not back into the line it comes from', () => {
    const { site: line } = clicks(['infeed', 'belt', 'mill']);
    expect(work(click(line, 'operator', { picked: ['mill-1'] }).site, 'operator-1')).toEqual({ at: 'mill-1', from: 'belt-1' });
    const onward = clicks(['mill-1', 'belt'], {}, line).site, far = { ...onward, items: onward.items.map((i) => (i.id === 'belt-2' ? { ...i, at: { ...i.at, x: i.at.x + 5 } } : i)) };
    expect(work(click(onward, 'operator').site, 'operator-1')).toEqual({ at: 'mill-1', from: 'belt-1', to: 'belt-2' });
    // An end further away is still better than nowhere.
    expect(work(click(far, 'operator').site, 'operator-1').to).toBe('belt-2');
  });

  it('takes from what stands about only what the machine works on', () => {
    const cartons = site(item('mill-1'), item('pallet-1', 3, 0));
    expect(work(click(cartons, 'operator').site, 'operator-1')).toEqual({ at: 'mill-1' });
    const from = (load: string) => work(click(site(item('mill-1'), item('trolley-1', 3, 0, 0, { load })), 'operator').site, 'operator-1').from;
    expect([from('blank'), from(ownGood({ like: 'blank', name: 'Brass block', mass: 3 })), from(ownGood({ like: 'blank', size: [0.2, 0.1, 0.06] }))]).toEqual(['trolley-1', 'trolley-1', undefined]);
  });
});

describe('a carrier', () => {
  it('takes from the nearest place with goods to the nearest other one that has room for them, and starts there', () => {
    const { site: all } = click(site(item('pallet-1', 2, 0, 0, { load: 'none' }), item('pallet-2', 5, 0), item('pallet-3', 9, 0, 0, { load: 'none' }), item('bench-1', 5, 9)), 'carrier');
    expect([work(all, 'carrier-1'), of(all, 'carrier-1').at]).toEqual([{ from: 'pallet-2', to: 'pallet-1' }, placeAt(all, 'pallet-2')]);
  });

  it('empties the end of a line, and a second one looks for something else to do', () => {
    const { site: line } = clicks(['infeed', 'belt']), all = { ...line, items: [...line.items, item('pallet-1', 3, 0, 0, { load: 'none' }), item('pallet-2', 0, -5)] };
    const two = clicks(['carrier', 'carrier'], {}, all).site;
    expect([work(two, 'carrier-1').from, work(two, 'carrier-1').to, work(two, 'carrier-2').from]).toEqual(['belt-1', 'pallet-1', 'pallet-2']);
  });

  it('has nothing to do on an empty stage', () => {
    expect(work(click(site(item('pallet-1', 3, 0, 0, { load: 'none' })), 'carrier').site, 'carrier-1')).toEqual({});
  });
});
