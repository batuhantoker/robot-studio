/** A part that is worked on all over, from the first finish to the next part. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { scale } from '@/core/math/linear/vec';
import type { Mate, Now } from '@/core/site/run/behaviour';
import { type Does, finishOf } from '@/core/site/surface/finishes';
import { countOf, patchOf } from '@/core/site/surface/patch';
import { QUIET, type Work, gets, goesOn, newWork, seen, shareOf } from '@/core/site/surface/work';

const patch = patchOf('panel', 0.6, 0.4, { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0] }), EVERY = 6, DT = 0.1;
const { p: spot, n: out } = patch.at(0.5, 0.5), tool = { p: spot, way: scale(out, -1) };
const mate = (does: Does, through = 0, gets = true): Mate => ({ does, gets, through, clear: true });

/** A part with these at work on it; `goes` lets so many seconds go by. */
function bench(...crew: Mate[]) {
  const m = newWork(), told: string[] = [];
  const now = { m, dt: DT, id: 'h', around: { crew: () => crew, comes: () => told.push('comes'), goes: () => told.push('goes') } } as unknown as Now<unknown, Work>;
  const goes = (seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) goesOn(now, patch, EVERY); };
  goes(DT);
  return { m, now, crew, told, goes };
}

describe('a part', () => {
  it('waits while nobody works on it, and stays as it is', () => {
    const { m, goes, told } = bench();
    goes(60);
    expect(m).toMatchObject({ n: 1, is: 'there', job: '', past: [] });
    expect(told).toEqual(['comes']);
  });

  it('is sanded, then painted, then scanned, whoever comes first', () => {
    const { m, goes, crew } = bench(mate('scan'), mate('paint'), mate('sand'));
    for (const [i, does] of (['sand', 'paint', 'scan'] as const).entries()) {
      expect(m.job).toBe(does);
      crew[2 - i].through = 1;
      goes(DT);
    }
    expect(m).toMatchObject({ is: 'goes', past: [{ does: 'sand' }, { does: 'paint' }, { does: 'scan' }] });
  });

  it('remembers what was done to the one before it, how long that took, and how much of it was left out', () => {
    const { m, now, goes, crew } = bench(mate('sand'), mate('paint'));
    goes(2);
    for (let i = 0; i < 40; i++) gets(now, patch, { finish: finishOf({ does: 'sand', wide: 0.06 }), ...tool });
    const share = shareOf(m, patch, 'sand');
    crew[0].through = 1;
    goes(4);
    crew[1].through = 1;
    goes(DT);
    expect(m.last!.took).toBeCloseTo(6 + 2 * DT + EVERY, 6);
    const [sand, paint] = m.last!.past;
    expect([sand.does, paint.does, sand.share, paint.share]).toEqual(['sand', 'paint', share, 0]);
    expect(share).toBeGreaterThan(0.01);
    expect([sand.took, paint.took].map((t) => +t.toFixed(6))).toEqual([2 + 2 * DT, 4]);
    const { last } = m;
    goes(EVERY + DT);
    expect(m).toMatchObject({ n: 2, is: 'there', last });
  });

  it('is done with once all who do the same are through and get to it', () => {
    const { m, goes, crew } = bench(mate('sand', 1), mate('sand'), mate('sand', 0, false));
    goes(1);
    expect(m.job).toBe('sand');
    crew[1].through = 1;
    goes(DT);
    expect(m.is).toBe('goes');
  });

  it('isn’t done with by those who don’t get to it', () => {
    const { m, goes } = bench(mate('sand', 0, false), mate('paint'));
    goes(20);
    expect(m).toMatchObject({ is: 'there', job: 'sand' });
  });

  it('makes room for the next one, which is bare', () => {
    const { m, goes, crew, told } = bench(mate('sand'));
    crew[0].through = 1;
    goes(DT);
    goes(EVERY - 1);
    expect(m).toMatchObject({ n: 2, is: 'comes', job: '', past: [], coats: {}, done: {} });
    goes(1.2);
    expect(m).toMatchObject({ n: 2, is: 'there', job: 'sand' });
    expect(told).toEqual(['comes', 'goes', 'comes']);
  });

  it('goes on with what is left when somebody comes or goes', () => {
    const { m, goes, crew } = bench(mate('paint'));
    expect(m.job).toBe('paint');
    crew.push(mate('sand'));
    goes(DT);
    expect(m.job).toBe('sand');
    crew.pop();
    goes(DT);
    expect(m.job).toBe('paint');
  });
});

describe('a tool on it', () => {
  const sand = finishOf({ does: 'sand', wide: 0.06 }), { p, n } = patch.at(0.5, 0.5), way = scale(n, -1);

  it('leaves its mark as long as that is what is done now', () => {
    const { m, now, goes } = bench(mate('sand')), before = m.changes;
    goes(3);
    expect(gets(now, patch, { finish: finishOf({ does: 'paint', wide: 0.06 }), p, way })).toBe(false);
    expect([m.changes, m.still > QUIET]).toEqual([before, true]);
    expect(gets(now, patch, { finish: sand, p, way })).toBe(true);
    expect([m.changes, m.still]).toEqual([before + 1, 0]);
    expect(gets(now, patch, { finish: sand, p: [2, 0, 0], way })).toBe(false);
  });

  it('counts each dot once, when it has enough', () => {
    const { m, now } = bench(mate('sand'));
    for (let i = 0; i < 40; i++) gets(now, patch, { finish: sand, p, way });
    const enough = m.coats.sand!.filter((g) => g >= sand.enough).length;
    expect(enough).toBeGreaterThan(10);
    expect(m.done.sand).toBe(enough);
    expect(shareOf(m, patch, 'sand')).toBeCloseTo(enough / countOf(patch), 12);
    expect(shareOf(m, patch, 'paint')).toBe(0);
  });
});

it('is seen all the time it is there, and fades for the next', () => {
  const at = (is: Work['is'], t: number) => seen({ ...newWork(), is, t }, EVERY);
  expect([at('there', 0), at('there', 99), at('goes', 0), at('goes', 1.5)]).toEqual([1, 1, 1, 1]);
  expect(at('goes', 1.9)).toBeCloseTo(0.5, 9);
  expect([at('goes', 2.5), at('comes', 4), at('comes', EVERY)]).toEqual([0, 0, 1]);
  expect(at('comes', EVERY - 0.4)).toBeCloseTo(0.5, 9);
});
