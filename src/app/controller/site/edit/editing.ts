/** Building a stage with the mouse, a finger and the keys. */
import type { Studio } from '../../studio/studio';
import { bindSiteViews } from '../place';
import { bindSiteKeys } from './keys';
import { bindSitePointer } from './pointer';

export function bindSiteEditing(studio: Studio): void {
  bindSitePointer(studio);
  bindSiteKeys(studio);
  bindSiteViews(studio);
}
