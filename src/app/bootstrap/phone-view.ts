/** On a phone, a built robot is fitted into what the open Build sheet leaves of the stage, and to all of it again after. */
import type { Viewport } from '../../scene/viewport/viewport';

/** After `bindMobileStage`, which tells the viewport how much the sheet covers. */
export function bindPhoneView({ stage, frameAll }: Pick<Viewport, 'stage' | 'frameAll'>): void {
  let open = false;
  new MutationObserver(() => {
    const now = !!document.querySelector<HTMLElement>('.side.sheet .built')?.offsetParent;
    if (now === open) return;
    open = now;
    const { camera, controls } = stage, side = camera.position.clone().sub(controls.target).normalize();
    frameAll();
    // Framing turns to its own side of the robot; this one was chosen by hand.
    const far = camera.position.distanceTo(controls.target);
    camera.position.copy(controls.target).addScaledVector(side, far);
    controls.update();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}
