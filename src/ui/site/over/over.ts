/** Everything over the picture while a stage is built: what can be pulled, what comes next, and what is said about it. */
import { whileStaging } from '../../shell/staging';
import type { Desk } from '../desk';
import { overLayer } from './layer';
import { mountNext } from './next';
import { mountPulls } from './pulls';
import { mountTags } from './tags';

export function mountOver(stage: HTMLElement, desk: Desk): void {
  const layer = overLayer(desk);
  stage.append(layer.el);
  const frame = [mountPulls(desk, layer), mountNext(desk, layer), mountTags(desk, layer)];
  let on = false;
  layer.el.hidden = true;
  whileStaging(desk.store, () => {
    [on, layer.el.hidden] = [true, false];
    return () => void ([on, layer.el.hidden] = [false, true]);
  });
  desk.onFrame(() => on && frame.forEach((f) => f()));
}
