import { describe, expect, it } from 'vitest';
import { roomOnDeck } from '@/core/build/checks/room';
import { arm, base, loadout } from './parts';

const at = (x: number, y: number) => ({ at: { x, y, yaw: 0 } });

describe('room on the deck', () => {
  it('fits in the middle, and up to a tenth of its radius over an edge', () => {
    // A foot 0.1 m round on a deck of 0.6 by 0.4 m: 0.09 m of it has to stay on.
    for (const [x, y] of [[0, 0], [0.21, 0], [-0.21, 0], [0, 0.11], [0, -0.11], [0.21, -0.11]]) expect(roomOnDeck(loadout(at(x, y)))).toBeNull();
    for (const [x, y] of [[0.212, 0], [-0.212, 0], [0, 0.112], [0, -0.112]]) expect(roomOnDeck(loadout(at(x, y)))?.level).toBe('stop');
  });

  it('goes by the free area, also where an arm usually stands off its middle', () => {
    const front = { base: base({ size: [0.6, 0.4], middle: [-0.2, 0.05] }) }, room = (x: number, y: number) => roomOnDeck(loadout({ ...front, ...at(x, y) }))?.text;
    for (const [x, y] of [[0, 0], [0.01, 0.16], [-0.41, -0.06]]) expect(room(x, y)).toBeUndefined();
    expect(room(0.05, 0)).toBe('The Arm hangs 5 cm over the front edge of the deck.');
    expect(room(-0.45, 0)).toBe('The Arm hangs 5 cm over the back edge of the deck.');
    expect(room(-0.2, -0.1)).toBe('The Arm hangs 5 cm over the right edge of the deck.');
  });

  it('says over which edge it hangs, and how far', () => {
    const text = (x: number, y: number) => roomOnDeck(loadout(at(x, y)))!.text;
    expect(roomOnDeck(loadout(at(0.24, 0)))).toEqual({ level: 'stop', part: 'arm', short: 'Off the deck', text: 'The Arm hangs 4 cm over the front edge of the deck.' });
    expect(text(-0.25, 0)).toBe('The Arm hangs 5 cm over the back edge of the deck.');
    expect(text(0, 0.16)).toBe('The Arm hangs 6 cm over the left edge of the deck.');
    expect(text(0.23, -0.17)).toBe('The Arm hangs 7 cm over the right edge of the deck.');
  });

  it('says when it would not fit anywhere on it', () => {
    const wide = { arm: arm({ radius: 0.25 }) };
    expect(roomOnDeck(loadout(wide))).toEqual({ level: 'stop', part: 'arm', short: 'Too wide', text: 'The Arm is 50 cm across at its foot; the Cart has room for 40 cm.' });
    expect(roomOnDeck(loadout({ ...wide, base: base({ size: [0.45, 0.8] }) }))).toBeNull();
    expect(roomOnDeck(loadout({ arm: arm({ radius: 0.222 }) }))).toBeNull();
  });
});
