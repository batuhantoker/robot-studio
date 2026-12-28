/** Arms that go all over a part: what rules one out before it is loaded, and what counts as having done it. */
import { describe, expect, it } from 'vitest';
import { doneOver, overOf, ruledOver } from '@/app/site/compare/over';
import { armPart } from '@/core/build/parts/table';
import type { EffectorKind } from '@/core/robot/schema/types';
import type { Settings, Site } from '@/core/site/types';
import type { Did } from '@/app/site/trial/counts';
import { item, site } from '../../../support/site/made';

const PANEL = { part: 'panel', length: 1.2, width: 0.8, lean: 60, low: 0.6 };
const stage = (set: Settings = {}, on = 'holder-1'): Site => ({ ...site(item('holder-1', 3, 1, 0.5, { ...PANEL, ...set }), item('belt-1', 9, 9)), robots: [{ key: 'main', at: { x: 0, y: 0, yaw: 0 }, set: { on } }] });
const why = (arm: string, tool: EffectorKind = 'sander', set: Settings = {}) => ruledOver(arm, tool, overOf(stage(set), 'main', tool)!);

it('is about the part that the robot works on, with a tool that does', () => {
  expect(overOf(stage(), 'main', 'spray_gun')).toMatchObject({ id: 'holder-1', does: 'paint', at: { x: 3, y: 1 } });
  expect([overOf(stage(), 'main', 'parallel'), overOf(stage({}, 'belt-1'), 'main', 'sander'), overOf(stage({}, ''), 'main', 'sander')]).toEqual([null, null, null]);
});

describe('what rules an arm out', () => {
  it('is that it lifts too little for the tool and what comes with it', () => {
    expect(armPart('armor-par6')!.rating!.payload).toBeLessThan(1);
    expect([why('armor-par6'), why('armor-par6', 'spray_gun')]).toEqual(['Too weak to press a sander onto the part', 'Too weak for a spray gun and its hoses']);
    // A sander weighs 1.2 kg and has to be pressed on; a spray gun is lighter.
    expect([why('armor-kinova-gen3'), why('armor-kinova-gen3', 'spray_gun')].map((w) => w.startsWith('Too weak'))).toEqual([true, false]);
  });

  it('is that the part is too large for it from any one place, however it lies', () => {
    const large = { length: 2.4, width: 1.4 };
    expect([why('ur5e'), why('armor-ur10e', 'sander', large)]).toEqual(['', '']);
    for (const lean of [0, 60, 90]) expect(why('ur5e', 'sander', { ...large, lean }), `${lean}`).toMatch(/^Gets to no more than [789][05]% of the part$/);
  });
});

it('has done it when nearly all of the part is, and says how much of it is not', () => {
  const past = (share: number) => [{ id: 'belt-1' }, { id: 'holder-1', name: 'Part holder 2', last: { past: [{ does: 'sand', took: 100, share }, { does: 'paint', took: 50, share: 0.2 }], took: 180 } }] as unknown as Did[];
  expect(doneOver({ things: past(0.97) }, { id: 'holder-1', does: 'sand' })).toEqual({ rate: 20, gets: 0.97, verdict: 'Part holder 2 takes 3:00 min a part, 1:40 min of it for sanding.' });
  expect(doneOver({ things: past(0.789) }, { id: 'holder-1', does: 'sand' })).toBe('Gets only 78% of the part sanded');
  expect([0.97, 0].map((share) => doneOver({ things: past(share) }, { id: 'holder-1', does: share ? 'scan' : 'sand' }))).toEqual(['Gets nothing of the part scanned', 'Gets nothing of the part sanded']);
  expect(doneOver({ things: [{ id: 'holder-1' } as Did] }, { id: 'holder-1', does: 'sand' })).toBe('Isn’t through with a part within an hour');
});
