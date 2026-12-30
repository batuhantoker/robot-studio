/** What a robot at a line says of units that want nothing of it, one after the other. */
import { describe, expect, it } from 'vitest';
import { type Good, newGood } from '@/core/site/goods';
import { craftOf } from '@/core/site/line/crafts/all';
import { CAR } from '@/core/site/products/car/car';
import { upTo } from '@/core/site/products/steps';
import { Idle } from '@/core/site/robots/line/idle';

const DOORS = ['door-front-left', 'door-rear-left'].map((id) => CAR.pieces.indexOf(id));
const car = (state: string): Good => ({ ...newGood('car'), done: upTo(CAR, state) });
/** One that hangs doors, after these have come by; `!` is one that it did something to. */
function after(...states: string[]) {
  const idle = new Idle(craftOf(CAR, 'fit'), DOORS, upTo(CAR, 'welded'));
  for (const state of states) idle.sees(car(state.replace('!', '')), state.endsWith('!'));
  return [idle.says.state, idle.says.text, idle.isSpare];
}
const NEXT = 'Waits for the next car';

describe('a robot at a line', () => {
  it('has nothing to do once two in a row have all of its work done', () => {
    expect([after(), after('tailgate'), after('tailgate', 'tailgate')]).toEqual([['waits', NEXT, false], ['waits', NEXT, true], ['waits', 'Cars have their doors already', true]]);
  });

  it('is held up once two in a row can’t have it done', () => {
    expect([after('roof'), after('roof', 'roof')]).toEqual([['waits', NEXT, false], ['blocked', 'Cars aren’t welded yet', false]]);
  });

  it('goes on as before with the next one that wants it, or that it did it to', () => {
    expect([after('roof', 'roof', 'welded'), after('roof', 'roof', 'tailgate!'), after('roof', 'welded', 'roof')]).toEqual(Array(3).fill(['waits', NEXT, false]));
  });

  it('knows by the line whether they come with that done, until the first one is there', () => {
    const early = (state: string) => new Idle(craftOf(CAR, 'fit'), DOORS, upTo(CAR, state)).isSpare;
    expect([early('welded'), early('tailgate')]).toEqual([false, true]);
  });
});
