/** The check between the robots on the stage, when it can't be made. */
import { describe, expect, it, vi } from 'vitest';
import { StageCheck } from '@/app/collision/stage';
import { identityTransform } from '@/core/math/linear/transform';
import { robot, stand } from '../../support/line-robots';

describe('a check that fails', () => {
  it('says so, leaves the stage running, and starts again with other robots', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}), said: boolean[] = [];
    const stage = new StageCheck(() => identityTransform(), (failed) => said.push(failed));
    // Robots without a model behind them, which can't be put into one.
    const broken = [stand('a', robot(), 0), stand('b', robot(), 0)];
    expect(stage.meetings(broken)).toEqual([]);
    expect(stage.meetings(broken)).toEqual([]);
    expect(said.at(-1)).toBe(true);
    expect(error).toHaveBeenCalledTimes(1);
    stage.meetings(broken.slice(1));
    expect(said.at(-1)).toBe(false);
    error.mockRestore();
  });
});
