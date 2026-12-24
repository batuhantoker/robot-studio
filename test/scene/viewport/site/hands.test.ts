/** A mouse and fingers on a built stage: whatever they take hold of stays under them. */
import { describe, expect, it } from 'vitest';
import { siteCamera } from './fake-site';

/** All of the place in view, a second after it was opened. */
function open() {
  const s = siteCamera();
  s.enter();
  s.frames();
  return s;
}
const mouse = (x: number, y: number, more = {}) => ({ clientX: x, clientY: y, ...more });
const finger = (pointerId: number, x: number, y: number) => ({ pointerType: 'touch', pointerId, clientX: x, clientY: y });

describe.each([['from the side', false], ['from above', true]])('%s', (_, above) => {
  const seen = () => {
    const s = open();
    if (above) s.view.lookDown();
    s.frames();
    return s;
  };

  it('a wheel comes nearer to what is under it, and goes away from it again', () => {
    const { view, send, frames, floor, off } = seen(), spot = floor(500, 640), { size } = view;
    for (const deltaY of [-150, 100]) {
      for (let i = 0; i < 4; i++) send('wheel', mouse(500, 640, { deltaY, deltaMode: 0, ctrlKey: false }));
      frames();
      expect(off(spot, 500, 640)).toBeLessThan(1);
    }
    expect(view.size).toBeLessThan(0.99 * size);
  });

  it('two fingers move it and bring it nearer or further, however far they close', () => {
    const { view, send, off, floor } = seen();
    for (const [from, to] of [[60, 180], [180, 60]]) {
      const spot = floor(700, 600), { size } = view;
      send('pointerdown', finger(1, 700 - from, 600));
      send('pointerdown', finger(2, 700 + from, 600));
      for (let i = 1; i <= 10; i++) {
        const apart = from + ((to - from) * i) / 10;
        send('pointermove', finger(1, 700 - apart + 3 * i, 600 - 2 * i));
        send('pointermove', finger(2, 700 + apart + 3 * i, 600 - 2 * i));
      }
      expect(off(spot, 730, 580)).toBeLessThan(0.5);
      expect(view.size / size).toBeCloseTo(from / to, 1);
      for (const id of [1, 2]) send('pointerup', finger(id, 0, 0));
    }
  });

  it('a drag moves the view along the floor: with any button from above, not with the first from the side', () => {
    for (const [button, moves] of [[0, above], [2, !above]] as const) {
      const { send, off, floor } = seen(), spot = floor(500, 640);
      send('pointerdown', mouse(500, 640, { button }));
      send('pointermove', mouse(620, 560, { button }));
      expect(off(spot, 620, 560) < 0.5).toBe(moves);
      expect(off(spot, 500, 640) < 0.5).toBe(!moves);
    }
  });
});

it('lets go of the view while something else has it, and on a stage that is not built', () => {
  for (const other of [(s: ReturnType<typeof open>) => (s.controls.enabled = false), (s: ReturnType<typeof open>) => (s.now.shown = false)]) {
    const s = open(), spot = s.floor(500, 640);
    other(s);
    s.send('wheel', mouse(500, 300, { deltaY: -400, deltaMode: 0 }));
    s.send('pointerdown', mouse(500, 640, { button: 2 }));
    s.send('pointermove', mouse(700, 640, { button: 2 }));
    expect(s.off(spot, 500, 640)).toBeLessThan(1e-6);
  }
});

it('stops a move of the view when it takes hold', () => {
  const s = siteCamera();
  s.enter();
  s.frames(10);
  s.send('pointerdown', mouse(500, 640, { button: 2 }));
  const { size } = s.view;
  s.frames(5);
  expect(s.view.size).toBeCloseTo(size, 9);
});
