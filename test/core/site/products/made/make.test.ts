/** What is worked out from a product that somebody has written down, tried on a bench with a hole in its top, a lid and a round pot. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { productOf } from '@/core/site/products/all';
import type { ProductData } from '@/core/site/products/made/data';
import { made } from '@/core/site/products/made/make';

const BENCH: ProductData = {
  name: 'Work bench', one: 'bench', many: 'benches',
  parts: {
    legs: { size: [1.2, 0.6, 0.8], at: [0, 0, 0], mass: 20, shapes: [{ frame: [1.2, 0.6, 0.8] }] },
    'side-wall': { size: [1.2, 0.004, 0.7], at: [0, 0.302, 0.05], mass: 9 },
    back: { size: [0.004, 0.6, 0.7], at: [-0.602, 0, 0.05], mass: 5 },
    lid: { size: [1.2, 0.6, 0.03], at: [0, 0, 0.8], mass: 12, by: 'glue', color: '#333333' },
    pot: { size: [0.3, 0.3, 0.2], at: [0.2, 0.1, 0.83], mass: 3, shapes: [{ drum: [0.3, 0.2] }], after: ['lid'], look: 'metal' },
  },
  welds: [{ part: 'side-wall', to: 'legs', edges: ['front', 'back'] }, { part: 'back', to: 'legs', edges: ['left', 'top'], every: 0.3 }],
};
const bench = made('bench', BENCH);

describe('a product as plain data', () => {
  it('is spoken of as somebody says, or by its name', () => {
    expect([bench.id, bench.label, bench.one, bench.many]).toEqual(['bench', 'Work bench', 'bench', 'benches']);
    const { one, many, colours } = made('x', { name: 'Fridge', parts: BENCH.parts, colors: ['white'] });
    expect([one, many, colours]).toEqual(['fridge', 'fridges', ['white']]);
    expect([bench.parts.legs.label, bench.parts['side-wall'].label]).toEqual(['Legs', 'Side wall']);
  });

  it('is welded first, then gets its coats, and then all else', () => {
    expect(bench.steps).toEqual(['legs', 'side-wall', 'back', 'welded', 'primed', 'painted', 'lid', 'pot', 'checked']);
    expect(bench.pieces.map((id) => bench.parts[id].after)).toEqual([[], ['legs'], ['legs'], ['painted'], ['lid']]);
    // What is only bare sheet until then can’t go on any more once the body has its coats.
    expect(bench.pieces.map((id) => !!bench.parts[id].steel)).toEqual([true, true, true, false, false]);
    expect(made('x', { name: 'X', parts: BENCH.parts }).steps).toEqual([...bench.pieces, 'checked']);
    expect(made('x', { ...BENCH, steps: ['legs', 'lid', 'side-wall', 'back', 'pot'] }).steps).toEqual(['legs', 'lid', 'side-wall', 'back', 'pot']);
    // One that is to get the coats as well is written down before them.
    const { pot: { after: _, ...pot }, ...others } = BENCH.parts, { parts } = made('x', { ...BENCH, parts: { ...others, pot }, steps: ['legs', 'side-wall', 'back', 'welded', 'lid', 'primed', 'painted', 'pot'] });
    expect([parts.lid.after, parts.pot.after]).toEqual([['welded'], ['painted', 'lid']]);
  });

  it('has nothing shut in before it is there: what lies further out goes on later, whatever comes first in the list', () => {
    const size: Vec3 = [0.3, 0.3, 0.1], mass = 1, { steps, parts } = made('x', { name: 'Pack', parts: {
      tray: { size: [1, 0.6, 0.12], at: [0, 0, 0], mass }, cover: { size: [1, 0.6, 0.02], at: [0, 0, 0.12], mass }, handle: { size: [0.1, 0.02, 0.02], at: [0, 0, 0.14], mass },
      left: { size, at: [-0.3, 0, 0.01], mass }, right: { size, at: [0.3, 0, 0.01], mass }, plug: { size: [0.05, 0.05, 0.05], at: [0.6, 0, 0.05], mass },
    } });
    expect(steps).toEqual(['tray', 'left', 'right', 'cover', 'handle', 'plug', 'checked']);
    expect(['left', 'cover', 'handle', 'plug'].map((id) => parts[id].after)).toEqual([['tray'], ['tray', 'left', 'right'], ['tray', 'cover'], ['tray']]);
    // So it is with what gets welded.
    const box = made('x', { name: 'Box', parts: { base: { size: [1, 1, 0.1], at: [0, 0, 0], mass }, bracket: { size: [0.3, 0.3, 0.2], at: [0, 0, 0.1], mass }, cover: { size: [1, 1, 0.02], at: [0, 0, 0.3], mass } }, welds: ['bracket', 'cover'].map((part) => ({ part, to: 'base', edges: ['left'] })) });
    expect(['bracket', 'cover'].map((id) => box.parts[id].after)).toEqual([['base'], ['base', 'bracket']]);
    // The back wall comes from behind like the plate that it hides, and the door from the other side.
    expect(['plate', 'back', 'door'].map((id) => productOf('cabinet').parts[id].after)).toEqual([['painted'], ['painted', 'plate'], ['painted']]);
  });

  it('may have come this far, and is brought these parts', () => {
    expect(bench.states).toEqual([['legs', 'Legs'], ['side-wall', 'With side wall'], ['back', 'Not welded yet'], ['welded', 'Welded'], ['primed', 'Primed'], ['painted', 'Painted'], ['lid', 'With lid'], ['pot', 'Finished'], ['checked', 'Checked']]);
    // The lid can be put on from both sides, the pot only from the left.
    expect(Object.entries(bench.sets).map(([id, { label, parts }]) => [id, label, parts.join()])).toEqual([
      ['left', 'All on the left', 'lid,pot'], ['lid', 'Lid', 'lid'], ['pot', 'Pot', 'pot'], ['side-wall', 'Side wall', 'side-wall'], ['back', 'Back', 'back'],
    ]);
    const { pot, ...others } = BENCH.parts, { left, right } = made('x', { ...BENCH, parts: { ...others, pot: { ...pot, at: [0.2, -0.1, 0.83] }, box: { ...pot, at: [0.2, 0.1, 0.83] } } }).sets;
    expect([left.parts, right.parts]).toEqual([['lid', 'box'], ['lid', 'pot']]);
    // What somebody has written down comes first.
    expect(Object.entries(made('x', { ...BENCH, sets: { 'top-parts': ['lid', 'pot'] } }).sets).slice(0, 2).map(([id, { label, parts }]) => [id, label, parts])).toEqual([['top-parts', 'Top parts', ['lid', 'pot']], ['left', 'All on the left', ['lid', 'pot']]]);
  });

  it('is held in the middle of the outside of each part, or where it is said', () => {
    expect(bench.pieces.map((id) => bench.parts[id].hold.n)).toEqual([[0, 0, 1], [0, 1, 0], [-1, 0, 0], [0, 0, 1], [0, 0, 1]]);
    expect(bench.parts['side-wall'].hold.p.map((v) => +v.toFixed(6))).toEqual([0, 0.304, 0.4]);
    expect(bench.parts.legs.hold.p).toEqual([0, 0, 0.8]);
    const other = made('x', { name: 'X', parts: { legs: BENCH.parts.legs, wall: { ...BENCH.parts['side-wall'], hold: [0.3, 0, 0.2] }, plate: { ...BENCH.parts['side-wall'], side: 'right' } } });
    expect([other.parts.wall.hold.p, other.parts.plate.hold.p].map((p) => p.map((v) => +v.toFixed(6)))).toEqual([[0.3, 0.304, 0.25], [0, 0.3, 0.4]]);
    expect(other.parts.plate.hold.n).toEqual([0, -1, 0]);
  });

  it('is closed to robots where its parts are, also between beams, and round where one is', () => {
    expect([[0, 0, 0.4], [0, 0, 0.9], [0.2, 0.1, 0.93], [0.34, 0.24, 0.93]].map((p) => bench.outside(p as Vec3) < 0)).toEqual([true, false, true, false]);
    expect(bench.outside([0.8, 0, 0.4])).toBeCloseTo(0.2, 9);
    expect(bench.box.map((v) => v.map((x) => +x.toFixed(6)))).toEqual([[-0.604, -0.3, 0], [0.6, 0.304, 1.03]]);
    expect(bench.feet.map((v) => +v.toFixed(3))).toEqual([0.45, -0.454]);
  });

  it('says where a line from inside comes out of a part, and what of its box a part fills', () => {
    expect(bench.through('side-wall', [0.3, 0.1, 0.4], [0, 1, 0]).map((v) => +v.toFixed(6))).toEqual([0.3, 0.304, 0.4]);
    // Between two legs is nothing that a cup could hold.
    expect(bench.through('legs', [0, 0.1, 0.4], [0, 1, 0])[1]).toBeGreaterThan(100);
    expect([bench.fills('legs', [0, 0, 0.4], 0.05), bench.fills('legs', [0.58, 0.28, 0.4], 0.05), bench.fills('pot', [0.14, 0.14, 0.1], 0.02), bench.fills('pot', [0.1, 0, 0.1], 0.02)]).toEqual([false, true, false, true]);
  });
});
