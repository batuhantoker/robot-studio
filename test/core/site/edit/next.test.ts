import '../../../support/stand-ins/fill';
import { describe, expect, it } from 'vitest';
import { fullNote } from '@/core/site/edit/land';
import { type Choice, followed, followers } from '@/core/site/edit/next';
import { FULL } from '@/core/site/edit/place';
import { flat } from '@/core/site/frames';
import { kindOf } from '@/core/site/kinds';
import { layout } from '@/core/site/layout';
import type { Site } from '@/core/site/types';
import { click, clicks } from '../../../support/clicks';
import { joints, loose } from '../../../support/joints';
import { item, site } from '../../../support/site';

const said = (s: Site, id: string, port?: string) => { const { title, all } = followers(layout(s), id, port); return { title, all: all.map((c) => c.label).filter((l) => l !== 'Press') }; };
const { site: line } = clicks(['infeed', 'belt', 'mill'], { view: flat(1, 2, 0.9) });

describe('what comes next', () => {
  it('is offered in one order, the end of the line last', () => {
    const next = ['Belt', 'Rollers', 'Curve left', 'Curve right', 'Slope', 'Merge', 'Split', 'CNC mill', 'Lathe', 'Carton sealer', 'Inspection'];
    expect(said(line, 'belt-1')).toEqual({ title: 'What comes next?', all: [...next, 'Parts out'] });
    expect(said(click(site(), 'outfeed').site, 'outfeed-1')).toEqual({ title: 'What comes before?', all: [...next, 'Parts in'] });
  });

  it('is only what one can set things down on past a machine that is emptied by hand', () => {
    const { title, all } = followers(layout(line), 'mill-1'), kinds = all.map((c) => kindOf(c.kind)!);
    expect([title, kinds.every((k) => k.ports && k.stands), all[0].kind, all.some((c) => c.kind === 'outfeed')]).toEqual(['What comes next?', true, 'belt', false]);
  });

  it('is nothing where no end is free, there is no such thing, or the stage is full', () => {
    const full = site(item('belt-1'), ...Array.from({ length: FULL - 1 }, (_, i) => item(`bollard-${i + 1}`, i, 9)));
    expect([said(line, 'infeed-1').all, said(line, 'gone-1').all, said(line, 'belt-1', 'in').all, said(full, 'belt-1').all]).toEqual([[], [], [], []]);
    expect(followed(layout(full), 'belt-1', 'out', { kind: 'belt', label: 'Belt' })).toEqual({ site: full, id: '', note: fullNote });
    expect(followed(layout(line), 'infeed-1', 'out', { kind: 'belt', label: 'Belt' })).toEqual({ site: line, id: '' });
  });

  it('marks what was chosen the last time, if it fits here too', () => {
    const all = layout(line), left: Choice = { kind: 'curve', label: 'Curve left', set: { side: 'left' } };
    const likely = (id: string, last?: Choice) => { const f = followers(all, id, undefined, last); return f.all[f.likely].label; };
    expect([likely('belt-1'), likely('belt-1', left), likely('mill-1', { kind: 'outfeed', label: 'Parts out' })]).toEqual(['Belt', 'Curve left', 'Belt']);
  });

  it('is put there exactly, every choice at every end', () => {
    const { site: ends } = clicks(['belt', 'split', 'merge'], { view: flat(0, 0, 2.2) });
    for (const { id, ports } of [...layout(ends).items.values()].map((p) => ({ id: p.item.id, ports: p.ports }))) for (const port of ports) for (const choice of followers(layout(ends), id, port.id).all) {
      const { site: after, id: put } = followed(layout(ends), id, port.id, choice), kind = after.items.find((i) => i.id === put)!;
      expect([kind.kind, loose(after)]).toEqual([choice.kind, []]);
      if (!['mill', 'lathe', 'press'].includes(choice.kind)) expect(joints(after).length).toBeGreaterThan(joints(ends).length);
    }
  });

  it('goes on and on with the first choice', () => {
    let now = click(site(), 'infeed').site, id = 'infeed-1';
    for (let i = 0; i < 6; i++) { const { all, likely } = followers(layout(now), id); ({ site: now, id } = followed(layout(now), id, undefined, all[likely])); }
    expect([joints(now).length, loose(now), id]).toEqual([6, [], 'belt-6']);
  });
});
