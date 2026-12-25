/** What has stopped the whole stage, as a problem: two robots that would have touched, or one that would have touched itself or the floor. */
import { type Problem, pair } from '../../../core/site/check/problem';
import { freed } from '../../../core/site/edit/copy';
import { roomOf } from '../../collision/scenery';
import type { Studio } from '../../studio/studio';
import { drawn, roomy } from './touching';

/** Of two robots the one that was moved `last` is moved away first, else the one that isn't in control. */
export function stopped(studio: Studio, last: readonly string[] = []): Problem[] {
  const { store: { state }, site } = studio, { stopped: stop, activeKey, scene } = state;
  if (!stop) return [];
  const [one, other] = stop.robots;
  if (!other) return [{ id: `stop:${one}`, level: 'wrong', words: ['Stopped: ', { id: one }, stop.contact.b === 'floor' ? ' would touch the floor.' : ' would touch itself.'] }];
  const first = last.includes(one) !== last.includes(other) ? last.includes(one) : other === activeKey;
  const apart = (key: string) => () => freed(site.plant.layout, key, roomy(site.standings(), drawn(studio).flatMap((r) => {
    const base = scene.find((s) => s.key === r.key)?.base;
    return base ? [[r.key, roomOf(r, base)] as const] : [];
  })));
  return [{
    id: pair('stop', one, other), level: 'wrong', words: ['Stopped: ', { id: one }, ' and ', { id: other }, ' would touch.'], label: 'Move one away',
    tries: (first ? [one, other] : [other, one]).map(apart),
  }];
}
