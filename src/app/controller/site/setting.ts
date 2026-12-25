/** The builder works on the user's own stage, whatever setting was there. One with nothing on it gives way to that again. */
import type { EnvironmentId } from '../../../scene/stage/environment';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';

export function bindOwnStage(store: Store<StudioState>): void {
  let before: EnvironmentId = 'open';
  const show = (environment: EnvironmentId) => store.set({ surroundings: { ...store.state.surroundings, environment } });
  store.on(['mode'], ({ mode, site, surroundings: { environment } }) => {
    if (mode === 'stage' && environment !== 'built') {
      before = environment;
      show('built');
    } else if (mode !== 'stage' && environment === 'built' && !site.items.length) show(before);
  });
}
