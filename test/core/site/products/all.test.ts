/** What every product has to keep to, whoever wrote it down: the robots and the line only know what it says of itself. */
import { describe, expect, it } from 'vitest';
import { add, dot, norm, scale, sub } from '@/core/math/linear/vec';
import { isPart, isWhole, nameIn, partOf, productIn, productOf, products, whatOf } from '@/core/site/products/all';
import { barsOf } from '@/core/site/products/bars';
import { COLOURS } from '@/core/site/products/colours';
import { boxOf, upTo } from '@/core/site/products/steps';
import { capital } from '@/core/site/products/words';
import { graspsOf } from '@/core/site/robots/line/fit/grasps';
import { CUPS, JAWS } from '../../../support/site/car/big';

const ALL = products(), WORK = ['welded', 'primed', 'painted', 'checked'];

it('is found by its name, and its parts by theirs', () => {
  for (const product of ALL) for (const part of product.pieces) {
    const what = whatOf(product, part);
    expect([productOf(product.id), productIn(what), productIn(product.id)]).toEqual([product, product, product]);
    expect([isWhole(product.id), isPart(what), isWhole(what), isPart(product.id), nameIn(what), partOf(what)]).toEqual([true, true, false, false, part, product.parts[part]]);
  }
  // Whoever names one that isn't there gets the first one.
  expect([productOf('nothing'), productOf(undefined)]).toEqual([ALL[0], ALL[0]]);
});

describe.each(ALL.map((p) => [p.id, p] as const))('%s', (_, product) => {
  const { parts, pieces, steps, states, sets } = product, at = (step: string) => steps.indexOf(step);

  it('comes about step by step, each part after what it is fixed to', () => {
    expect([pieces.every((id) => at(id) >= 0), steps.every((s) => s in parts || WORK.includes(s)), new Set(steps).size, pieces]).toEqual([true, true, steps.length, Object.keys(parts)]);
    for (const id of pieces) for (const word of parts[id].after) expect(at(word) >= 0 && at(word) < at(id), `${id} after ${word}`).toBe(true);
    expect(parts[steps[0]].after).toEqual([]);
    // It is welded, primed and painted in that order, if at all.
    const work = WORK.map(at).filter((i) => i >= 0);
    expect(work).toEqual([...work].sort((a, b) => a - b));
    for (const [step, label] of states) expect([at(step) >= 0, label === capital(label), label.length <= 26]).toEqual([true, true, true]);
    for (const { parts: some, label } of Object.values(sets)) expect([some.length > 0, some.every((id) => id in parts), label.length <= 26, label]).toEqual([true, true, true, capital(label)]);
    expect([product.colours.length > 0, product.colours.every((c) => c in COLOURS), /^[a-z]/.test(product.one + product.many)]).toEqual([true, true, true]);
  });

  it('is held by each of its parts where that is, with cups or with jaws', () => {
    const loose: string[] = [];
    for (const id of pieces) {
      const { at: [x, y, z], size: [l, w, h], hold: { p, n }, mass, by } = parts[id];
      expect([id, norm(n), mass > 0]).toEqual([id, expect.closeTo(1, 6), true]);
      expect([id, [Math.abs(p[0] - x) - l / 2, Math.abs(p[1] - y) - w / 2, z - p[2], p[2] - z - h].filter((v) => v > 0.002)]).toEqual([id, []]);
      if (id !== steps[0] && !graspsOf(by === 'bolts' ? JAWS : CUPS, whatOf(product, id)).length) loose.push(id);
      expect(barsOf(whatOf(product, id)).all.length, id).toBeGreaterThan(0);
    }
    expect(loose).toEqual([]);
  });

  it('has a box that all of it is in', () => {
    const [lo, hi] = product.box, { low, high } = boxOf(product, steps);
    // But for mirrors.
    for (let k = 0; k < 2; k++) expect([low[k] > lo[k] - 0.15, high[k] < hi[k] + 0.15]).toEqual([true, true]);
    for (const id of pieces) expect(product.outside(add(parts[id].hold.p, scale(parts[id].hold.n, 0.3)))).toBeGreaterThan(-0.9);
    expect(product.outside([hi[0] + 1, 0, 1])).toBeGreaterThan(0.45);
    for (const x of product.feet) expect(x > lo[0] && x < hi[0]).toBe(true);
  });

  it('is welded and painted from outside, where it is', () => {
    const { outside } = product, spots = product.spots(), strokes = product.strokes();
    expect([spots.length > 0, strokes.length > 0]).toEqual([at('welded') >= 0, at('painted') >= 0]);
    expect(new Set(spots.map((s) => s.id)).size).toBe(spots.length);
    for (const { id, joins, p, n, free } of spots) {
      expect([id, joins.every((part) => at(part) >= 0 && at(part) < at('welded')), norm(n), norm(free), dot(n, free)]).toEqual([id, true, expect.closeTo(1, 6), expect.closeTo(1, 6), expect.closeTo(0, 1)]);
      expect(Math.abs(outside(p)), id).toBeLessThan(0.06);
    }
    for (const { seam, way, long } of strokes) {
      expect([seam, way.length > 1, long]).toEqual([seam, true, expect.closeTo(way.slice(1).reduce((sum, { p }, i) => sum + norm(sub(p, way[i].p)), 0), 9)]);
      for (const { p, n } of way) expect([outside(add(p, scale(n, 0.2))) > 0.1, norm(n)]).toEqual([true, expect.closeTo(1, 6)]);
    }
  });

  it('has glue on what is glued, and on nothing else', () => {
    for (const id of pieces) {
      const dabs = product.bead(id);
      expect([id, dabs.length > 7]).toEqual([id, parts[id].by === 'glue']);
      for (const { p, n } of dabs) expect([dot(n, parts[id].hold.n) < 0, [0, 1, 2].every((k) => Math.abs(p[k] - parts[id].at[k] - (k === 2 ? parts[id].size[2] / 2 : 0)) < parts[id].size[k] / 2 + 0.01)], id).toEqual([true, true]);
    }
  });

  it('weighs and takes up as much as what is on it so far', () => {
    const all = steps.map((s) => boxOf(product, upTo(product, s)));
    for (let i = 1; i < all.length; i++) for (let k = 0; k < 3; k++) expect(all[i].low[k] <= all[i - 1].low[k] && all[i].high[k] >= all[i - 1].high[k]).toBe(true);
  });
});
