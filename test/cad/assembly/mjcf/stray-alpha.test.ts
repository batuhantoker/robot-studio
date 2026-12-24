import { describe, expect, it } from 'vitest';
import { strayAlpha } from '@/cad/assembly/mjcf/build';

describe('model transparency', () => {
  it('treats an alpha on most parts as an export artefact', () => {
    expect(strayAlpha([0.2, 0.3, 0.3, 1])).toBe(true);
  });

  it('keeps a few real translucent parts', () => {
    expect(strayAlpha([1, 1, 1, 0.4])).toBe(false);
    expect(strayAlpha([1, 1])).toBe(false);
  });
});
