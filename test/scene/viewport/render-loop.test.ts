/** The drawing goes down to a coarser picture where that helps, and only there. */
import { afterEach, expect, it, vi } from 'vitest';
import type { Tier } from '@/scene/stage/quality';
import type { Stage } from '@/scene/stage/renderer';
import { type FrameSource, RenderLoop } from '@/scene/viewport/render-loop';

/** A clock that only goes on by what a picture takes, and how the last one was drawn. */
const fake = vi.hoisted(() => ({ now: 0, draws: 0, tier: '' }));
vi.mock('@/scene/viewport/render-frame', () => ({ renderFrame: (_stage: unknown, _post: unknown, tier: Tier) => { [fake.tier, fake.now] = [tier.name, fake.now + fake.draws]; } }));
vi.mock('@/scene/stage/post', () => ({ createPost: () => ({ ao: {}, setClipping() {} }) }));
afterEach(() => void vi.restoreAllMocks());

/** How it is drawn after so many pictures, each of which takes so long to draw, and to move on what is in it (ms). */
function after(pictures: number, draws: number, thinks: number): string {
  let tick = () => {};
  vi.spyOn(performance, 'now').mockImplementation(() => fake.now);
  fake.draws = draws;
  const stage = { renderer: { setAnimationLoop: (fn: () => void) => { tick = fn; } }, controls: { update() {} } } as unknown as Stage;
  const source = { advance: () => { fake.now += thinks; return null; }, applyInset() {}, look() {}, transparentView: () => false, setShadowSize() {} } satisfies FrameSource;
  new RenderLoop(stage, source, [], fake.now);
  for (let i = 0; i < pictures; i++) tick();
  return fake.tier;
}

it('gets coarser where the drawing is slow, step by step', () => {
  expect([after(100, 60, 1), after(150, 60, 1), after(400, 60, 1)]).toEqual(['high', 'medium', 'low']);
});

it('stays as good as it is while robots think for a long time, which no coarser picture makes up for', () => {
  expect([after(1000, 16, 1), after(1000, 16, 100)]).toEqual(['high', 'high']);
});
