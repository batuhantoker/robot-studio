import { expect, it } from 'vitest';
import { PANELS } from '@/core/site/products/car/panels';
import { CAR, HANG, STEPS, boxOf, colourOf, inOrder, isPanel, massOf, paintedIn, panelsOn, upTo } from '@/core/site/products/car/steps';
import { COLOURS, type ColourId } from '@/core/site/products/colours';

it('puts every panel on once, and nothing on a floor that is not there', () => {
  expect(STEPS.filter(isPanel).sort()).toEqual(Object.keys(PANELS).sort());
  expect(new Set(STEPS).size).toBe(STEPS.length);
  expect(STEPS[0]).toBe('floor');
});

it('welds the body before it hangs the doors, and paints it before the glass', () => {
  const at = (word: (typeof STEPS)[number]) => STEPS.indexOf(word);
  for (const id of ['floor', 'side-left', 'side-right', 'roof'] as const) expect(at(id)).toBeLessThan(at('welded'));
  for (const id of ['door-front-left', 'bonnet', 'tailgate'] as const) expect([at('welded') < at(id), at(id) < at('primed')]).toEqual([true, true]);
  for (const id of ['windscreen', 'windows-left', 'bumper-front', 'wheel-rear-right'] as const) expect(at(id)).toBeGreaterThan(at('painted'));
});

it('knows its colour, and that of a car painted twice', () => {
  for (const colour of Object.keys(COLOURS) as ColourId[]) expect(colourOf(upTo('checked', colour))).toBe(colour);
  expect([colourOf(['floor']), colourOf(['painted']), colourOf(['painted-red', 'painted-green']), colourOf(['painted-plaid'])]).toEqual([null, 'blue', 'green', 'blue']);
});

it('has the same words for cars that look alike, however they came about', () => {
  const done = upTo('checked', 'red');
  expect(inOrder([...done, 'roof', 'polished'].reverse())).toEqual(done);
  expect(inOrder(['painted', 'floor'])).toEqual(['floor', paintedIn('blue')]);
});

it('grows and gets heavier until it is a small car', () => {
  let mass = 0;
  for (const step of STEPS) {
    const now = massOf(upTo(step));
    expect(now).toBeGreaterThanOrEqual(mass);
    mass = now;
  }
  expect(mass).toBe(Object.values(PANELS).reduce((sum, p) => sum + p.mass, 0));
  const { low, high } = boxOf(upTo('welded'));
  expect([high[0] - low[0], high[1] - low[1]].map((v) => v < 4 && v > 1.6)).toEqual([true, true]);
  expect(low[2]).toBe(0);
  // Its mirrors stand out on both sides.
  expect(CAR.size).toEqual([expect.closeTo(4, 1), expect.closeTo(2.06, 1), expect.closeTo(1.45, 2)]);
  expect(boxOf(upTo('checked')).low[2]).toBeCloseTo(-HANG, 6);
  expect(panelsOn(upTo('checked')).length).toBe(20);
});
