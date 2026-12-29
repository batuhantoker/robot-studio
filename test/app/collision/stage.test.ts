/** The check between the robots on the stage, when it can't be made. */
import { describe, expect, it, vi } from 'vitest';
import { StageCheck } from '@/app/collision/stage';
import { type Transform, identityTransform, translation } from '@/core/math/linear/transform';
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

  it('gives back the memory of a team that broke down', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}), stage = new StageCheck(() => identityTransform());
    const pair = [stand('a', robot(), 0), stand('b', robot(), 0)], dispose = vi.fn();
    stage['robots'] = pair.map((r) => r.session);
    stage['team'] = { place() {}, touching() { throw new Error('out of memory'); }, dispose } as never;
    expect(stage.meetings(pair)).toEqual([]);
    expect(stage.meetings(pair)).toEqual([]);
    expect(dispose).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});

describe('robots that come one after the other', () => {
  it('are looked after together once the last of them is there, and those that were there all the while', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}), [a, b, c, d] = ['a', 'b', 'c', 'd'].map((key) => stand(key, robot(), 0));
    let isComing = true;
    const stage = new StageCheck(() => identityTransform(), () => {}, () => isComing), place = vi.fn(), team = { place, touching: () => [{ a: 0, b: 1, dist: 0 }], dispose: vi.fn() };
    stage['robots'] = [a, b].map((r) => r.session);
    stage['team'] = team as never;
    // The third stands in front of them in the list, and still the two that touch are named right.
    expect(stage.meetings([c, a, b, d]).map((m) => [m.a, m.b])).toEqual([['a', 'b']]);
    expect([place.mock.calls.length, team.dispose.mock.calls.length]).toEqual([2, 0]);
    isComing = false;
    stage.meetings([c, a, b, d]);
    expect([team.dispose.mock.calls.length, stage['robots'].length]).toEqual([1, 4]);
    error.mockRestore();
  });

  it('are looked after anew as soon as one of them has gone, whoever else comes', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}), [a, b, c] = ['a', 'b', 'c'].map((key) => stand(key, robot(), 0)), dispose = vi.fn();
    const stage = new StageCheck(() => identityTransform(), () => {}, () => true);
    stage['robots'] = [a, b].map((r) => r.session);
    stage['team'] = { place() {}, touching: () => [], dispose } as never;
    stage.meetings([a, c]);
    expect([dispose.mock.calls.length, stage['robots']]).toEqual([1, [a.session, c.session]]);
    error.mockRestore();
  });
});

describe('where a robot stands', () => {
  it('is on its feet by its own pose, not as it was drawn, unless it is bolted down or a clip carries it', () => {
    const stage = new StageCheck(() => identityTransform()), place = vi.fn();
    const legged = Object.assign(robot(), { base: 'floating' }), arm = Object.assign(robot(), { base: 'fixed' });
    stage['robots'] = [legged, arm];
    stage['team'] = { place, touching: () => [] } as never;
    const feet = (body: Transform | null) => {
      place.mockClear();
      stage.meetings([stand('a', legged, 0, { body }), stand('b', arm, 1, { body })]);
      return place.mock.calls.map((call) => call[3]);
    };
    expect(feet(null)).toEqual([true, false]);
    expect(feet(identityTransform())).toEqual([false, false]);
  });

  it('tells of what moves on it without a joint', () => {
    let gap = 0.01;
    const jaw = () => translation([gap, 0, 0]), part = { body: 1, module: 'tool', places: [], mesh: () => ({ vertices: [] }) };
    const gripper = Object.assign(robot(), { assembly: { drawn: [{ ...part }, { ...part, on: jaw }, { ...part, on: jaw }] } });
    const stage = new StageCheck(() => identityTransform()), jaws = () => stage.placed([stand('a', gripper, 0)])[0].jaws!;
    const shut = jaws();
    expect(shut).toHaveLength(12);
    expect(jaws()).toEqual(shut);
    gap = 0.05;
    expect(jaws()).not.toEqual(shut);
  });
});
