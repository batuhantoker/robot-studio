import '../../../support/stand-ins/fill';
import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import type { Say } from '@/core/site/run/behaviour';
import { robotSays, thingSays } from '@/ui/site/list/says';
import type { Doing } from '@/ui/stage/scene-robots/controls';
import { item, site } from '../../../support/site';

const says = (id: string, said: Say | null) => thingSays({ layout: layout(site(item(id))), says: () => said }, id);

describe('what a row tells', () => {
  const runs: Say = { state: 'works', text: 'Runs' }, stuck: Say = { state: 'blocked', text: 'Held up' };

  it('is how a machine is doing, but of a belt or a gate only what holds it up', () => {
    expect(says('infeed-1', runs)).toBe(runs);
    expect(says('belt-1', runs)).toEqual({ text: '2 m' });
    expect(says('belt-1', stuck)).toBe(stuck);
    expect(says('gate-1', { state: 'off', text: 'Shut' }).state).toBeUndefined();
  });

  it('is its size when there is nothing to say, and nothing once it is gone', () => {
    expect(says('bench-1', null)).toEqual({ text: '1.5 × 0.75 m' });
    expect(thingSays({ layout: layout(site()), says: () => runs }, 'belt-1')).toEqual({ text: '' });
  });

  it('is what a robot does, that it holds still, or that it isn’t there yet', () => {
    const robot = (now: Doing | null) => robotSays({ doing: () => now }, 'main');
    expect(robot({ label: 'Wave', plays: true })).toEqual({ text: 'Wave', state: 'works' });
    expect(robot(null)).toEqual({ text: 'Holds its pose' });
    expect(robot({ label: 'Stage', plays: false })).toEqual({ text: 'Holds its pose' });
    expect(robot({ label: 'Loading…', plays: false })).toEqual({ text: 'Loading…' });
  });
});
