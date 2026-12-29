/** Which tools a robot on the stage can be given, and what it can be set to do with each. */
import { describe, expect, it } from 'vitest';
import { PLACE } from '@/core/site/robots/fields';
import { suits } from '@/ui/site/picked/fields/rows';
import { asks, offered } from '@/ui/site/picked/fields/tool';
import type { Skill } from '@/ui/stage/scene-robots/controls';

const HOLDS: Skill = { does: 'holds', tool: 'vacuum_pad', stands: true }, SANDS: Skill = { does: 'covers', tool: 'sander', stands: true }, WELDS: Skill = { does: 'welds', tool: 'weld_gun', stands: true }, BARE: Skill = { does: null, tool: null, stands: true };

describe('the tools', () => {
  it('are those that hold things, work on parts all over or weld cars, and none', () => {
    const kinds = offered(null).map(([kind]) => kind);
    expect(kinds).toEqual(expect.arrayContaining(['none', 'parallel', 'vacuum_pad', 'sander', 'spray_gun', 'scanner', 'weld_gun']));
    for (const kind of ['torch', 'spindle', 'screwdriver', 'flange']) expect(kinds).not.toContain(kind);
    expect(offered('sander')).toEqual(offered(null));
  });

  it('have the one it wears among them, whatever that is', () => {
    expect(offered('torch').at(-1)).toEqual(['torch', 'Welding torch']);
  });

  it('are to be changed elsewhere where one is a part of the robot', () => {
    expect(asks({ does: 'holds', built: true, stands: false })).toBe('You can change its tool under Build.');
  });

  it('are asked for where a robot can’t work without', () => {
    expect([HOLDS, SANDS, { does: null, stands: false } as Skill].map(asks)).toEqual(['', '', '']);
    expect(asks(BARE)).toBe('With a tool that holds things, sands, paints, scans or welds it can work here.');
    expect(asks({ does: null, built: true, stands: true })).toBe('To work here it needs a tool that holds things, sands, paints, scans or welds. You can choose one under Build.');
  });
});

describe('what a robot can be set to', () => {
  const shown = (skill: Skill, set = {}, panels = false): string[] => Object.keys(PLACE.fields).filter((key) => suits(key, skill, set, panels));

  it('is what its tool is for', () => {
    expect(shown(HOLDS)).toEqual(['from', 'at', 'to', 'stand']);
    expect(shown(SANDS)).toEqual(['on', 'stand']);
    expect(shown(SANDS, { on: 'holder-1' })).toEqual(['on', 'speed', 'stand']);
    // A spot takes as long as it takes.
    expect([shown(WELDS), shown(WELDS, { on: 'carline-1' })]).toEqual([['on', 'stand'], ['on', 'stand']]);
    expect(shown({ ...BARE, stands: false })).toEqual([]);
  });

  it('is a line for cars once it takes panels, which don’t go anywhere else', () => {
    expect(shown(HOLDS, { from: 'hangers-1' }, true)).toEqual(['from', 'on', 'stand']);
    expect(shown(HOLDS, { from: 'hangers-1', at: 'mill-1', on: 'carline-1' }, true)).toEqual(['from', 'at', 'on', 'stand']);
  });

  it('is also a job it was given with another tool, so that it can be taken off it', () => {
    expect(shown(HOLDS, { on: 'holder-1' })).toEqual(['from', 'at', 'to', 'on', 'stand']);
    expect(shown(SANDS, { to: 'pallet-1' })).toEqual(['from', 'at', 'to', 'on', 'stand']);
  });
});
