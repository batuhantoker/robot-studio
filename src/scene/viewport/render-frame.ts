/** Draw one frame: with AO when the tier and view allow. */
import type { Post } from '../stage/post';
import type { Tier } from '../stage/quality';
import type { Stage } from '../stage/renderer';

export function renderFrame({ renderer, resize }: Stage, post: Post, tier: Tier, transparentView: boolean): void {
  const { clientWidth: w, clientHeight: h } = renderer.domElement, ratio = Math.min(devicePixelRatio || 1, tier.pixelRatio);
  post.setSize(w, h, ratio);
  if (renderer.getPixelRatio() !== ratio) {
    renderer.setPixelRatio(ratio);
    resize();
  }
  // Glass and ghosts are transparent; AO would darken them as if they were solid.
  post.render(!tier.ao || transparentView);
}
