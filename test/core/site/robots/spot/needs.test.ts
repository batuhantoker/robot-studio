/** What a robot's job asks of an arm: watched on somebody who needs none for it. */
import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import { needsOf } from '@/core/site/robots/spot/needs';
import type { Item, Settings } from '@/core/site/types';
import { away, feed } from '../../../../support/site/arms';
import { docked } from '../../../../support/site/docked';
import { chain, item, site } from '../../../../support/site/made';

const LOW = { width: 0.4, height: 0.65 };
const empty = (items: Item[], set: Settings): Plant => new Plant({ ...site(...items), robots: [{ key: 'main', at: { x: 0, y: 0, yaw: 0 }, set }] });
const boxes = chain({ x: -1.6, y: 0.5, yaw: 0 }, ['infeed-1', { ...LOW, what: 'box', every: 4 }], ['belt-1', { ...LOW, length: 1.2 }]), pallet = item('pallet-1', 0, -0.8, 0, { load: 'none' }), dock = docked({ x: 0, y: -6, yaw: -Math.PI / 2 });

describe('what a job asks for', () => {
  it('is every place on a pallet, from the end of the belt, and what lies there already', () => {
    const all = needsOf(empty([...boxes, pallet], { from: 'belt-1', to: 'pallet-1' }), 'main', 300), spots = all.map(({ places: [p] }) => [p.x, p.y, p.z].map((v) => v.toFixed(2)).join());
    expect(all.length).toBeGreaterThan(20);
    expect(new Set(spots).size).toBe(all.length);
    expect(new Set(all.map(({ lies }) => lies.x.toFixed(2))).size).toBe(1);
    expect(all.map(({ beside }) => beside.length)).toEqual(all.map((_, i) => i));
    expect(all.every(({ any, from, to, good }) => !any && from === 'belt-1' && to === 'pallet-1' && good.what === 'box')).toBe(true);
    // On the stage, where they lay then.
    expect(all[5].beside.map(({ at }) => [at.x, at.y, at.z].map((v) => v.toFixed(2)).join())).toEqual(spots.slice(0, 5));
  });

  it('is every place where something lies on a pallet, with what still lay beside it, not what the next one brings', () => {
    const [full] = [empty([item('pallet-1', 0, -0.8, 0, { load: 'carton', cartons: 2 }), ...away(2, 0.4, 0.5), ...dock], { from: 'pallet-1', to: 'belt-2' })], many = full.on('pallet-1').length, all = needsOf(full, 'main', 400);
    expect(all.length).toBe(many);
    // One full pallet after the other was taken off.
    expect(all.every((n) => n.times > 1 && n.any)).toBe(true);
    expect(all.map(({ beside }) => beside.length)).toEqual(all.map((_, i) => many - 1 - i));
    for (const { lies, beside } of all) for (const { at } of beside) expect(Math.hypot(at.x - lies.x, at.y - lies.y, at.z - lies.z)).toBeGreaterThan(0.1);
  });

  it('is one place after the other of a machine and of a belt, where any will do', () => {
    const items = [...feed(), ...away(2, 0.4, 0.5), item('press-1', 0, -0.85, Math.PI / 2, { cycle: 17 })], set = { from: 'belt-1', at: 'press-1', to: 'belt-2' }, all = needsOf(empty(items, set), 'main', 200);
    expect(all.map(({ from, to, any }) => [from, to, any])).toEqual([['belt-1', 'press-1', false], ['press-1', 'belt-2', true]]);
    expect(all[0].times).toBeGreaterThan(3);
    // All along the belt, whatever rode on it at the time.
    const free = empty(items, set).places(all[1].good, 'belt-2'), xs = free.map((p) => p.x);
    expect([Math.min(...xs) < 0.6, Math.max(...xs) > 1.2]).toEqual([true, true]);
    for (let seconds = 200; seconds < 232; seconds += 2) expect(needsOf(empty(items, set), 'main', seconds)[1].places).toEqual(free);
  });

  it('is nothing for somebody without a job, or where nothing comes', () => {
    expect(needsOf(empty(feed(), {}), 'main', 60)).toEqual([]);
    expect(needsOf(empty([item('belt-1', -0.7, 0.5), ...away(2, 0.4, 0.5)], { from: 'belt-1', to: 'belt-2' }), 'main', 60)).toEqual([]);
  });
});
