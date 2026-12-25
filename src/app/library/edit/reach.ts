/** Finds out what a built robot really reaches once it stands on the stage: in the background, a few milliseconds at a time. */
import { kept, measuredOn } from '../../../core/build/checks/measured';
import { loadoutOf } from '../../../core/build/choices';
import { searchReach } from '../../../core/build/search/reach';
import { armOnBase } from '../../robots/reach/arm-on-base';
import type { RobotSession } from '../../robots/session';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';
import { partsInfo } from '../builder/parts';
import { catalog } from '../catalog';

/** Less than a third of a frame. */
const SLICE_MS = 5;
/** The robot is drawn first; and how often it looks whether a video is still being recorded. */
const START_MS = 60;
const WAIT_MS = 400;

/** The robot in control is gone once `session` answers with another: its model is freed soon after, and the search must not touch it. */
export function watchReach(store: Store<StudioState>, session: () => RobotSession | null): void {
  let timer = 0;
  store.on(['sessionVersion'], () => {
    clearTimeout(timer);
    const s = session(), recipe = s?.recipe, l = recipe && loadoutOf(recipe, partsInfo(catalog()));
    if (!s || !l || measuredOn(recipe, store.state.reach)) return;
    let steps: ReturnType<typeof searchReach> | null = null;
    const tick = () => {
      if (session() !== s) return;
      if (store.state.rendering) return void (timer = window.setTimeout(tick, WAIT_MS));
      const end = performance.now() + SLICE_MS;
      if (!steps) {
        const standing = armOnBase(s, recipe.arm, l.arm.foot.reach);
        if (!standing) return;
        steps = searchReach(standing, l);
      }
      let step = steps.next();
      while (!step.done && performance.now() < end) step = steps.next();
      if (step.done) store.set({ reach: kept(recipe, step.value) });
      else timer = window.setTimeout(tick, 0);
    };
    timer = window.setTimeout(tick, START_MS);
  });
}
