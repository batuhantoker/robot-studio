/** The line under the arm's buttons: what it holds, lacks or waits for. */
import { describe, expect, it } from 'vitest';
import { armNote } from '@/ui/pilot/arm';
import type { ArmReadout } from '@/ui/pilot/view';

const arm = (more: Partial<ArmReadout> = {}): ArmReadout =>
  ({ grips: true, closed: false, holding: null, loose: true, holds: true, arms: 1, stop: null, dragging: false, base: false, ...more });

describe('what is said of an arm', () => {
  it('is how to move it, for as long as there is nothing else to say', () => {
    expect(armNote(arm(), 'Drag the tool', false)).toBe('Drag the tool');
  });

  it('names what it holds, and why it holds nothing', () => {
    expect(armNote(arm({ closed: true, holding: 'Blue tote' }), '', false)).toBe('Holding the blue tote');
    expect(armNote(arm({ closed: true }), '', false)).toMatch(/^Closed on nothing/);
    expect(armNote(arm({ closed: true, why: 'That part is too wide for it' }), '', false)).toBe('That part is too wide for it');
  });

  it('keeps what there is no room for, and says so', () => {
    expect(armNote(arm({ closed: true, holding: 'Blue tote', why: 'No room for it here' }), '', false)).toBe('No room for it here');
  });

  it('knows that what is loose on a stage that was built comes and goes', () => {
    expect([armNote(arm({ loose: false, built: true }), '', false), armNote(arm({ loose: false, built: true, steel: true }), '', false)]).toEqual(['No parts in reach', 'No steel parts in reach']);
  });

  it('says that a magnet wants steel, and where there is some', () => {
    expect(armNote(arm({ closed: true, steel: true }), '', false)).toMatch(/only holds steel/);
    expect(armNote(arm({ steel: true, loose: false }), '', false)).toMatch(/No steel parts here/);
  });

  it('asks a running tool to be brought to a surface', () => {
    const glue = { grips: false, runs: 'Glue', running: true };
    expect(armNote(arm({ ...glue, far: true }), '', true)).toBe('Bring the tip down to a surface');
    expect(armNote(arm(glue), 'I K to move', true)).toBe('I K to move');
  });
});
