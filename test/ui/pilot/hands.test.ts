/** What the bar says of a humanoid's hand: a hand that grips, an arm without fingers, or a tool that runs. */
import { describe, expect, it } from 'vitest';
import { handWords } from '@/ui/pilot/hands';
import type { HandReadout } from '@/ui/pilot/view';

const hand = (more: Partial<HandReadout> = {}): HandReadout => ({ side: 1, closed: false, fingers: true, holding: null, moved: false, ...more });

describe('what is said of a hand', () => {
  it('grips and lets go', () => {
    expect(handWords(hand())).toMatchObject({ label: 'Grip', does: 'grip', on: false });
    expect(handWords(hand({ closed: true, holding: 'Tin' }))).toMatchObject({ label: 'Release', on: true, note: 'Holding the tin' });
  });

  it('says what keeps it from taking a part, or from laying one down', () => {
    expect(handWords(hand({ closed: true, why: 'That part is too large for one hand' })).note).toBe('That part is too large for one hand');
    expect(handWords(hand({ closed: true, holding: 'Tin', why: 'No room for it here' }))).toMatchObject({ label: 'Release', note: 'No room for it here' });
  });

  it('holds what it is pressed to without fingers', () => {
    expect(handWords(hand({ fingers: false }))).toMatchObject({ label: 'Hold', does: 'hold' });
  });

  it('starts and stops the tool it carries', () => {
    expect(handWords(hand({ runs: 'Weld' }))).toMatchObject({ label: 'Weld', does: 'start, stop', on: false, note: '' });
    expect(handWords(hand({ runs: 'Weld', running: true, far: true }))).toMatchObject({ label: 'Stop', on: true, note: 'Bring the tip to a surface' });
  });
});
