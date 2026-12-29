import { expect, it } from 'vitest';
import { copied, freed, pasted } from '@/core/site/edit/copy';
import { followed, followers } from '@/core/site/edit/landing/next';
import { FULL, type Robots } from '@/core/site/edit/place';
import { rng } from '@/core/math/random/rng';
import { flat, upon } from '@/core/site/frames';
import { GROUPS } from '@/core/site/kinds';
import { type Layout, layout } from '@/core/site/layout';
import { readSite } from '@/core/site/saved';
import type { Site, Spot } from '@/core/site/types';
import { click } from '../../../support/site/clicks';
import { clashes, joints, loose } from '../../../support/site/joints';
import { site } from '../../../support/site/made';

const KINDS = GROUPS.flatMap((g) => g.kinds);

/** The same choices and spots every time. */
function dice(seed: number) {
  const next = rng(seed), turn = () => (next() < 0.5 ? Math.floor(next() * 4) * (Math.PI / 2) : (next() - 0.5) * 6);
  return { next, one: <T>(all: readonly T[]): T => all[Math.floor(next() * all.length)], view: (far: number): Spot => flat((next() - 0.5) * 2 * far, (next() - 0.5) * 2 * far, Math.floor(next() * 4) * (Math.PI / 2)), spot: (far: number): Spot => flat((next() - 0.5) * 2 * far, (next() - 0.5) * 2 * far, turn()) };
}

const robotsAt = (...spots: Spot[]): Robots => new Map(spots.map((at, i) => [i ? `r${i + 1}` : 'main', { at, solids: [{ part: 'base', shape: 'box', at: upon(0, at.x, at.y, at.yaw), size: [0.3 + 0.35 * i, 0.3 + 0.35 * i, 0.5] }] }]));

/** What every site must keep to, whatever was done. */
function holds(all: Layout, does: string): void {
  const { site: s } = all;
  expect({ does, loose: loose(all), twice: s.items.length - new Set(s.items.map((i) => i.id)).size, odd: s.items.filter((i) => ![i.at.x, i.at.y, i.at.yaw].every(Number.isFinite)) }).toEqual({ does, loose: [], twice: 0, odd: [] });
  expect(readSite(JSON.parse(JSON.stringify(s)))).toEqual(s);
}

it('random clicks leave exact joints, nothing in anything else where the place was free to choose, and a site that reads back', () => {
  let [met, told] = [0, 0];
  // Among these there are clicks that change something else as well.
  for (let seed = 125; seed <= 140; seed++) {
    const { next, one, view: look, spot } = dice(seed), robots = robotsAt(...Array.from({ length: seed % 4 }, () => spot(3)));
    let now = layout(site()), last: string[] = [], stood = new Set(clashes(now, robots));
    for (let i = 0; i < 40; i++) {
      const kind = one(KINDS), { items } = now.site, chance = next(), picked = chance < 0.6 ? last : chance < 0.8 && items.length ? [one(items).id] : [], does = `${seed}.${i} ${kind.id} ${picked}`;
      const { site: after, id, note } = click(now, kind.id, { picked, view: look(4), robots }), all = layout(after), joined = joints(all), in_ = clashes(all, robots), more = in_.filter((c) => !stood.has(c));
      holds(all, does);
      // Only what goes to an end of what is picked may stand in something, and then nothing but the new one does.
      const free = !picked.length || !(kind.ports || kind.group === 'machines');
      expect({ does, more: more.filter((c) => free || !c.split(' ').includes(id)), lost: joints(now).filter((j) => !joined.includes(j)) }).toEqual({ does, more: [], lost: [] });
      // Besides the new one only what is said has changed, and nothing has moved.
      const others = after.items.filter((o) => o.id !== id && !items.includes(o));
      expect({ does, moved: others.filter((o) => items.find((n) => n.id === o.id)?.at !== o.at), told: !others.length || !!note }).toEqual({ does, moved: [], told: true });
      [met, told] = [met + Number(joined.length > joints(now).length), told + Number(!!note)];
      [now, last, stood] = [all, [id], new Set(in_)];
    }
  }
  expect([met > 30, told > 0]).toEqual([true, true]);
});

it('random drops, copies, pastes, choices and moves out keep to the same', () => {
  for (let seed = 101; seed <= 112; seed++) {
    const { next, one, spot } = dice(seed), robots = robotsAt(spot(3));
    let now = layout(site());
    for (let i = 0; i < 30; i++) {
      const { items } = now.site, ids = items.map((o) => o.id), some = ids.filter(() => next() < 0.15), way = Math.floor(next() * 6), belts = items.filter((o) => o.kind === 'belt'), does = `${seed}.${i} ${['clicks', 'drops', 'drops on a belt', 'copies', 'pastes', 'moves out'][way]} ${some}`;
      const after = ((): Site => {
        if (way === 1) return click(now, one(KINDS).id, { at: spot(6), robots }).site;
        if (way === 2 && belts.length) { const { at } = one(belts); return click(now, one(['merge', 'split', 'sealer', 'inspection']), { at: { ...at, yaw: at.yaw + next() }, robots }).site; }
        if (way === 3) return copied(now, some, robots).site;
        if (way === 4) return pasted(now, items.filter((o) => some.includes(o.id)), spot(8), robots).site;
        if (way === 5 && ids.length) return freed(now, one(ids), robots);
        const id = ids.length ? one(ids) : '', choice = followers(now, id).all;
        return choice.length ? followed(now, id, undefined, one(choice), { robots }).site : click(now, one(KINDS).id, { robots }).site;
      })();
      now = layout(after);
      holds(now, does);
      expect({ does, fits: after.items.length <= FULL }).toEqual({ does, fits: true });
    }
  }
});
