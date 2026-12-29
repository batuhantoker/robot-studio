import { describe, expect, it } from 'vitest';
import { fullNote } from '@/core/site/edit/landing/where';
import { FULL } from '@/core/site/edit/place';
import { flat, into, turned } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { overlap } from '@/core/site/solids';
import type { Site, Spot } from '@/core/site/types';
import { arm, click, clicks } from '../../../../support/site/clicks';
import { clashes, joints, loose } from '../../../../support/site/joints';
import { chain, item, portsOf, site } from '../../../../support/site/made';

const of = (s: Site, id: string) => s.items.find((i) => i.id === id)!;
const RIGHT = Math.PI / 2;

describe('something with ends', () => {
  it('joins the way on of what is selected and takes over its width, height and speed', () => {
    const before = site(...chain({ x: 1, y: 2, yaw: 0.7 }, ['belt-1', { width: 0.4, height: 1.05, speed: 0.5 }])), { site: after, id } = click(before, 'belt', { picked: ['belt-1'] });
    expect(joints(after)).toEqual(['belt-1.out > belt-2.in']);
    expect([loose(after), of(after, id).set]).toEqual([[], { width: 0.4, height: 1.05, speed: 0.5 }]);
  });

  it('goes before what is selected where nothing goes on from there', () => {
    const { site: after } = clicks(['outfeed', 'curve', 'infeed'], { view: flat(0, 0, 1.2) });
    expect([joints(after), loose(after)]).toEqual([['curve-1.out > outfeed-1.in', 'infeed-1.out > curve-1.in'], []]);
  });

  it('keeps the height of the line over a slope, up and down, and from below', () => {
    const { site: after } = clicks(['infeed', 'slope', 'belt', 'outfeed']), z = (id: string) => layout(after).items.get(id)!.ports.map((p) => p.at.z);
    expect(loose(after)).toEqual([]);
    expect(z('belt-1')[0]).toBeGreaterThan(0.86);
    const back = clicks(['outfeed', 'slope', 'belt']).site;
    expect([joints(back).length, loose(back)]).toEqual([2, []]);
    expect(layout(back).items.get('slope-1')!.ports.find((p) => p.way === 'out')!.at.z).toBeCloseTo(0.85, 9);
  });

  it('gets the length that joins both when a free inlet is straight ahead, whatever the turn', () => {
    for (const yaw of [0, 0.3, 2.5]) for (const gap of [0.5, 1.234, 3.9]) {
      const from = item('belt-1', 0, 0, yaw), { x, y } = portsOf(from)[1].at, to = item('belt-2', x + (gap + 1) * Math.cos(yaw), y + (gap + 1) * Math.sin(yaw), yaw), { site: after } = click(site(from, to), 'belt', { picked: ['belt-1'] });
      expect([joints(after), loose(after)]).toEqual([['belt-1.out > belt-3.in', 'belt-3.out > belt-2.in'], []]);
    }
  });

  it('does not reach for one that is too far, or not in line', () => {
    for (const [gap, aside] of [[4.2, 0], [0.4, 0], [2.5, 0.05]]) {
      const after = click(site(item('belt-1'), item('belt-2', gap + 2, aside)), 'belt', { picked: ['belt-1'] }).site;
      expect([joints(after), of(after, 'belt-3').set]).toEqual([['belt-1.out > belt-3.in'], {}]);
    }
  });

  it('branches off to the side that is clear, and turns to the one where it joins, unless told', () => {
    const side = (o: Site, kind: string, picked: string, set = {}) => { const { site: after, id } = click(o, kind, { picked: [picked] }, set); return [of(after, id).set.side ?? 'left', clashes(after)]; };
    const { site: s } = clicks(['infeed', 'belt', 'mill']);
    expect([side(s, 'merge', 'mill-1'), side(s, 'merge', 'belt-1', { side: 'left' })[0]]).toEqual([['right', []], 'left']);
    expect(side(s, 'merge', 'mill-1', { side: 'left' })).toEqual(['left', [expect.stringContaining('mill-1')]]);
    // Three quarters of a ring, to the left and to the right: only one curve closes it.
    for (const way of ['left', 'right']) {
      let [ring, last] = [site(), ''];
      for (const kind of ['belt', 'curve', 'belt', 'curve', 'belt', 'curve', 'belt']) ({ site: ring, id: last } = click(ring, kind, { picked: [last] }, kind === 'curve' ? { side: way } : {}));
      expect([side(ring, 'curve', last), joints(click(ring, 'curve', { picked: [last] }).site).length]).toEqual([[way, []], 8]);
    }
  });

  it('closes the gap that a piece taken out of a line has left, with one click', () => {
    const { site: line } = clicks(['infeed', 'belt', 'curve', 'belt', 'belt', 'belt', 'outfeed']), gone = { ...line, items: line.items.filter((i) => i.id !== 'belt-3') };
    const after = click(gone, 'belt', { picked: ['belt-2'] }).site;
    expect([joints(after).length, loose(after)]).toEqual([6, []]);
  });
});

describe('a machine at the end of a line', () => {
  const line = clicks(['infeed', 'belt'], { robots: arm() }).site, end = portsOf(of(line, 'belt-1'))[1].at;
  const places = (s: Site, id = 'mill-1') => { const p = layout(s).items.get(id)!, [own] = p.kind.stands!(p.it), c = Math.cos(p.item.at.yaw), n = Math.sin(p.item.at.yaw); return into(end, { x: p.item.at.x + c * own.x - n * own.y, y: p.item.at.y + n * own.x + c * own.y, yaw: p.item.at.yaw + own.yaw }); };

  it('has its working place 0.6 m past it, its door to the line, on the side away from the user', () => {
    for (const [yaw, side] of [[0, 1], [Math.PI, -1], [RIGHT, 1]]) {
      const { site: after } = click(line, 'mill', { picked: ['belt-1'], view: flat(0, 0, yaw) }), at = places(after);
      expect([at.x, at.y]).toEqual([expect.closeTo(0.6, 9), expect.closeTo(0, 9)]);
      expect(turned(at.yaw - side * RIGHT)).toBeCloseTo(0, 9);
    }
  });

  it('is on the other side where something stands, and holds its place even if both are taken', () => {
    const behind = { ...line, items: [...line.items, item('bench-1', end.x + 0.6, end.y + 1.6)] }, both = { ...behind, items: [...behind.items, item('bench-2', end.x + 0.6, end.y - 1.6)] };
    expect(turned(places(click(behind, 'mill', { picked: ['belt-1'] }).site).yaw + RIGHT)).toBeCloseTo(0, 9);
    const stuck = click(both, 'mill', { picked: ['belt-1'] }).site;
    expect([turned(places(stuck).yaw - RIGHT), clashes(stuck)]).toEqual([expect.closeTo(0, 9), ['bench-1 mill-1']]);
  });

  it('steps back a little from a belt that is wider than usual, and the next belt stays in line', () => {
    const wide = clicks(['infeed', 'belt'], {}, site()).site, all = { ...wide, items: wide.items.map((i) => ({ ...i, set: { width: 1 } })) }, after = clicks(['mill', 'belt', 'outfeed'], { picked: ['belt-1'] }, all).site;
    expect(clashes(after)).toEqual([]);
    expect(of(after, 'belt-2').at.y).toBeCloseTo(of(after, 'belt-1').at.y, 9);
    expect(of(after, 'belt-2').set.width).toBe(1);
  });

  it('has what it takes brought to it, unless the user chose what comes or the way there cannot carry it', () => {
    const what = (s: Site) => of(s, 'infeed-1').set.what ?? 'carton', { site: after, note } = click(line, 'lathe', { picked: ['belt-1'] });
    expect([what(after), note]).toEqual(['bar', 'Parts in now brings round bars.']);
    const chosen = { ...line, items: line.items.map((i) => (i.id === 'infeed-1' ? { ...i, set: { what: 'tote' } } : i)) }, kept = click(chosen, 'mill', { picked: ['belt-1'] });
    expect([what(kept.site), kept.note]).toEqual(['tote', undefined]);
    const rolls = clicks(['infeed', 'rollers', 'mill']);
    expect([what(rolls.site), rolls.notes]).toEqual(['carton', []]);
  });
});

describe('everything else', () => {
  it('takes the nearest place to the middle of the view that is clear, with a way round it', () => {
    expect(of(clicks(['bench']).site, 'bench-1').at).toEqual({ x: 0, y: 0, yaw: -RIGHT });
    for (const base of [0.4, 1]) {
      const robots = arm(flat(), base), { site: after } = click(site(), 'bench', { robots }), { x, y } = of(after, 'bench-1').at;
      expect([Math.hypot(x, y) < base / 2 + 1.3, clashes(after, robots)]).toEqual([true, []]);
    }
  });

  it('is turned to the view: conveyors run to the right, the rest shows its front', () => {
    for (const yaw of [0, RIGHT, Math.PI]) {
      const { site: after } = ['belt', 'bench', 'mill', 'lane', 'fence', 'area'].reduce((s, k) => click(s.site, k, { view: flat(0, 0, yaw) }), { site: site() });
      expect(after.items.map((i) => Math.round(turned(i.at.yaw - yaw) * 1000) / 1000 + 0)).toEqual([0, -1.571, -1.571, 0, 0, 0]);
    }
  });

  it('leaves the rounds that people walk free, theirs and those of others', () => {
    const s = ['bench', 'passer', 'rack', 'belt', 'passer', 'mill', 'pallet'].reduce((now, kind) => click(now, kind, { robots: arm() }, kind === 'passer' ? { walks: 'round' } : {}).site, site()), rounds = s.items.filter((i) => i.kind === 'passer').map(({ id, at }) => item(id.replace('passer', 'area'), at.x + 2, at.y, at.yaw, { length: 4, width: 0.8 }));
    const floor = (o: Site) => [...layout(o).items.values()].flatMap((p) => p.solids.map((q) => ({ ...q, at: { ...q.at, z: 0 } }))), ways = floor(site(...rounds));
    expect(rounds).toHaveLength(2);
    expect(floor({ ...s, items: s.items.filter((i) => i.kind !== 'passer') }).filter((a) => ways.some((b) => overlap(a, b) > 1e-3)).map((q) => q.part)).toEqual([]);
  });

  it('is set as a new one is, unless it is told how', () => {
    expect([{}, { walks: 'round' }, { pace: 0.8 }].map((set) => of(click(site(), 'passer', {}, set).site, 'passer-1').set)).toEqual([{ walks: 'about' }, { walks: 'round' }, { walks: 'about', pace: 0.8 }]);
  });

  it('starts a line 3 m to the left and 1.5 m behind, the next ones wherever there is room', () => {
    const view: Spot = { x: 5, y: -2, yaw: 0 }, one = click(site(), 'infeed', { view }).site, two = click(one, 'infeed', { view }).site;
    expect([of(one, 'infeed-1').at, of(two, 'infeed-2').at.x > 4]).toEqual([{ x: 2, y: -0.5, yaw: 0 }, true]);
  });

  it('keeps to the hall as long as there is room in it', () => {
    const hall = click(site(), 'hall', {}, { length: 6, width: 5 }).site, at = (view: Spot) => { const { x, y } = of(click(hall, 'bench', { view }).site, 'bench-1').at; return Math.abs(x) < 3 && Math.abs(y) < 2.5; };
    expect([at(flat()), at(flat(9, 1)), at(flat(-20, -30))]).toEqual([true, true, true]);
  });

  it('leaves a full stage as it is, and picks the hall that is there', () => {
    const full = site(...Array.from({ length: FULL }, (_, i) => item(`bollard-${i + 1}`, i, 0))), hall = click(site(), 'hall').site;
    expect(click(full, 'belt')).toEqual({ site: full, id: '', note: fullNote });
    expect(click(hall, 'hall')).toEqual({ site: hall, id: 'hall-1' });
  });
});
