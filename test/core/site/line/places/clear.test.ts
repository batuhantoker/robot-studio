/** A place lets nothing in while a robot that works there is in the way. */
import { expect, it, vi } from 'vitest';
import type { PlaceMemory } from '@/core/site/line/places/place';
import type { Mate } from '@/core/site/run/behaviour';
import { Plant } from '@/core/site/run/plant';
import { chain, site } from '../../../../support/site/made';

/** What comes of a line on which that robot works at the only place, after a minute, and once it has made way. */
function after(mate: Partial<Mate>): { stands: boolean; says: string; then: boolean } {
  const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1'], ['station-1', { wait: 600 }], ['lineend-1']))), one: Mate = { does: 'fit', gets: true, through: 0, clear: true, ...mate };
  const goes = (seconds: number) => { for (let i = 0; i < seconds * 30; i++) plant.advance(1 / 30); }, m = plant.memory('station-1') as PlaceMemory;
  vi.spyOn(plant.team, 'crew').mockImplementation((id) => (id === 'station-1' ? [one] : []));
  goes(60);
  const { stands } = m, says = plant.says('station-1')!.text;
  Object.assign(one, { clear: true });
  goes(60);
  return { stands, says, then: m.stands };
}

it('until it has made way', () => {
  expect(after({ clear: false })).toEqual({ stands: false, says: 'Waits for a robot to make way', then: true });
});

it('but not for one that does nothing there', () => {
  expect(after({ clear: false, gets: false }).stands).toBe(true);
  expect(after({}).stands).toBe(true);
});
