import { describe, expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { isNoWorse, mended, problems } from '@/core/site/check/all';
import { changed, moved } from '@/core/site/edit/change';
import { nudged } from '@/core/site/edit/moves/drag';
import type { Robots } from '@/core/site/edit/place';
import { flat, upon } from '@/core/site/frames';
import { GROUPS } from '@/core/site/kinds';
import { type Layout, layout } from '@/core/site/layout';
import type { Spot } from '@/core/site/types';
import { anySite } from '../../../support/site/any';
import { told, wrongs } from '../../../support/site/checks';
import { click, clicks } from '../../../support/site/clicks';
import { item, site } from '../../../support/site/made';

const KINDS = GROUPS.flatMap((g) => g.kinds);

function dice(seed: number) {
  const next = rng(seed), some = (far: number): number => (next() - 0.5) * 2 * far;
  return { next, some, one: <T>(all: readonly T[]): T => all[Math.floor(next() * all.length)], view: (far: number): Spot => flat(some(far), some(far), Math.floor(next() * 4) * (Math.PI / 2)) };
}

const robotAt = (at: Spot): Robots => new Map([['main', { at, solids: [{ part: 'base', shape: 'box', at: upon(0, at.x, at.y, at.yaw), size: [0.6, 0.6, 0.5] }] }]]);

/** A stage as clicks on cards make it, and nothing wrong with it but that some people have nothing to do. What there is no room for in the hall is left out. */
function proper(seed: number, many: number): { all: Layout; robots: Robots } {
  const { next, one, view } = dice(seed), robots = robotAt(view(3));
  let all = layout(site()), last: string[] = [];
  for (let i = 0; i < many; i++) {
    const kind = one(KINDS), on = kind.group === 'belts' && next() < 0.6, { site: s, id } = click(all, kind.id, { picked: on ? last : [], view: view(5), robots }), after = layout(s);
    if (problems(after, robots).some((p) => p.level === 'wrong' || p.id.startsWith('outside:'))) continue;
    [all, last] = [after, id ? [id] : []];
  }
  return { all, robots };
}

describe('another stage', () => {
  it('is no worse unless a joint comes apart or a new problem comes with it', () => {
    const base = { ...site(item('belt-1', 0), item('belt-2', 2), item('bench-1', 0, 4)), robots: [{ key: 'main', at: flat(0, -3) }] }, all = layout(base), at = flat(0, -3), robots: Robots = new Map([['main', { at, solids: [{ part: 'base', shape: 'box', at: upon(0, at.x, at.y), size: [0.6, 0.6, 1.2] }] }]]);
    const isFine = (id: string, x: number, y: number, leads?: string) => isNoWorse(moved(base, { [id]: flat(x, y) }), all, robots, leads);
    expect([all.next.size, isFine('bench-1', 1, 5), isFine('belt-2', 2, 3), isFine('bench-1', 0, 0)]).toEqual([1, true, false, false]);
    // A robot goes along with its place.
    expect([isFine('main', 0, -4), isFine('main', 2, 0), isFine('main', 2, 0, 'in:belt-2:main')]).toEqual([true, false, true]);
  });
});

describe('a stage that was built properly', () => {
  it('has nothing wrong with it', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { all, robots } = proper(seed, 30), said = problems(all, robots).filter((p) => !p.id.startsWith('work:') && !p.id.startsWith('goods:'));
      expect({ seed, said: said.map((p) => told(all, p)) }).toEqual({ seed, said: [] });
    }
  });

  it('is silent for a line with a machine and who works at it', () => {
    const { site: s } = clicks(['hall', 'infeed', 'belt', 'mill', 'operator']);
    expect(wrongs(s)).toEqual(['Operator has nowhere to put finished parts.']);
    expect(wrongs(clicks(['mill-1', 'belt', 'outfeed'], {}, s).site)).toEqual([]);
  });
});

describe('the button of a problem', () => {
  // Somebody who has nothing to do can only be helped where there is something to be done.
  it('puts it right and makes nothing else worse, or isn’t there', () => {
    let [found, solved] = [0, 0];
    const missed: string[] = [];
    for (let seed = 101; seed <= 160; seed++) {
      const { all: was, robots } = proper(seed, 16), { some, one } = dice(seed);
      let now = was;
      for (let i = 0; i < 3; i++) {
        const { id, set } = one(now.site.items), way = one(['shift', 'onto', 'onto', 'turn', 'height']), to = one(now.site.items).at;
        if (way === 'shift') now = layout(nudged(now, [id], { x: some(0.8), y: some(0.8) }));
        else if (way === 'onto') now = layout(moved(now.site, { [id]: { x: to.x + some(0.8), y: to.y + some(0.8), yaw: to.yaw } }));
        else if (way === 'turn') now = layout(moved(now.site, { [id]: { ...now.items.get(id)!.item.at, yaw: now.items.get(id)!.item.at.yaw + one([Math.PI / 2, Math.PI, 0.2]) } }));
        else if ('height' in now.items.get(id)!.it.set) now = layout(changed(now.site, id, { set: { ...set, height: 0.95 } }));
      }
      const before = problems(now, robots), joints = now.next.size;
      for (const p of before) {
        const after = mended(p, now, robots);
        if (!after && p.id.startsWith('work:')) continue;
        found++;
        if (!after) { missed.push(`${seed} ${told(now, p)}`); continue; }
        solved++;
        const next = layout(after), left = problems(next, robots).map((o) => o.id);
        expect({ seed, told: told(now, p), left: left.filter((o) => o === p.id || (o !== p.leads && !before.some((b) => b.id === o))), lost: Math.max(0, joints - next.next.size) }).toEqual({ seed, told: told(now, p), left: [], lost: 0 });
      }
    }
    expect({ found: found > 60, solved: solved / found > 0.95 }, `${solved} of ${found}\n${missed.join('\n')}`).toEqual({ found: true, solved: true });
  });
});

describe('the list', () => {
  it('begins with what can’t be', () => {
    const s = site(item('operator-1', 0, 5), item('belt-1'), item('bench-1', 0.5), item('bench-2', 0.5, 0.5)), levels = problems(layout(s), new Map()).map((p) => p.level);
    expect([levels[0], levels.at(-1)]).toEqual(['wrong', 'care']);
  });

  it('takes less than a picture for a full stage, on a slow computer too', () => {
    const items = Array.from({ length: 8 }, (_, k) => anySite(rng(k + 1)).items.map((i) => ({ ...i, id: `${i.id}${k}`, at: { ...i.at, x: i.at.x + 40 * k } }))).flat().slice(0, 200), all = layout(site(...items)), times: number[] = [];
    for (let i = 0; i < 15; i++) { const t = performance.now(); problems(all, new Map()); times.push(performance.now() - t); }
    expect(Math.min(...times)).toBeLessThan(16);
  });
});
