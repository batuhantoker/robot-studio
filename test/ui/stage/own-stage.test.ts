/** The user's own stage among the settings. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_SURROUNDINGS } from '@/scene/stage/surroundings';
import { toldOf } from '@/ui/stage/own-stage';
import { item, site } from '../../support/site/made';

const told = (environment: 'built' | 'lab', ...items: Parameters<typeof site>) => toldOf({ site: { ...site(...items), name: 'Machining line' }, surroundings: { ...DEFAULT_SURROUNDINGS, environment } });

describe('the user’s own stage among the settings', () => {
  it('asks to build one while there is none, also where an empty one is shown', () => {
    for (const environment of ['lab', 'built'] as const) expect(told(environment)).toMatchObject({ name: 'Build your own', there: false, on: false });
  });

  it('goes by its name once there is one, and is marked where it is shown', () => {
    expect(told('built', item('bench-1', 2))).toMatchObject({ name: 'Machining line', more: 'Your stage', there: true, on: true });
    expect(told('lab', item('bench-1', 2))).toMatchObject({ title: 'Show Machining line', there: true, on: false });
  });
});
