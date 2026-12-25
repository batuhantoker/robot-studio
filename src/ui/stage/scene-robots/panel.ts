/**
 * Robots on the stage: a button beside the gear opens the list of robots in the scene, where one is the
 * robot you control, each can be placed by number or with arrows on the stage, and more can be added.
 * Clicking a robot on the stage takes control of it. The list tells what each one is doing, and runs them all.
 */
import type { Store } from '../../../app/state/store';
import type { StudioState } from '../../../app/state/types';
import { BaseGizmo, movedBase } from '../../../scene/overlays/handles/base-gizmo';
import type { Stage } from '../../../scene/stage/renderer';
import { h } from '../../dom/h';
import { type SceneControls, activeKey } from './controls';
import { robotList } from './list';
import { robotPicker } from './picker';
import { stageStatus } from './status';

const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h9M6 20v-3h5v3M8.5 17l2.5-7 5 2.5"/><circle cx="11" cy="10" r="1.2"/><path d="M19 3v6M16 6h6"/></svg>';

export function mountSceneRobots(stageEl: HTMLElement, stage: Stage, store: Store<StudioState>, scene: SceneControls, onFrame: (fn: () => void) => void): void {
  const button = h('button.stage-gear.stage-robots', { title: 'On stage', 'aria-label': 'On stage', 'aria-expanded': 'false' });
  button.innerHTML = ICON;
  const count = h('span.cap.mu');
  const list = robotList(scene);
  const status = stageStatus(button, store, scene, list.rows);
  const picker = robotPicker(store, scene);
  const moveButton = h('button.tb', { title: 'Show arrows and a ring on the robot to slide and turn it' }, 'Move');
  const units = h('span', {}, ' Positions are in mm and degrees.');
  const panel = h('div.stage-settings.scene-panel', { hidden: true, role: 'dialog', 'aria-label': 'On stage' },
    h('div.stage-settings-head', {}, h('div.row', {}, h('h4', {}, 'On stage'), count), status.run),
    list.el,
    status.note,
    h('div.row.scene-actions', {}, picker.addButton, moveButton, h('button.tb', { onclick: () => scene.frameAll(), title: 'Fit every robot in view' }, 'Frame all')),
    picker.el,
    h('p.hint', {}, 'Click a robot to control it; one left in Trajectory or Motion keeps going.', units));
  stageEl.append(button, panel);

  let moving = false;
  // Pilot drives the robot and shifts the world under it; placing by hand would fight it.
  const piloting = () => (store.state.mode as string) === 'pilot';
  const gizmo = new BaseGizmo(stage, {
    root: (key) => scene.robotRoot(key),
    moved: (key, dx, dy, dyaw, done) => {
      const robots = scene.robots();
      const r = robots.find((x) => x.key === key);
      const active = robots.find((x) => x.active);
      if (!r || !active) return;
      const base = movedBase(r.base, active.base.yaw, dx, dy, dyaw);
      if (done) scene.setBase(key, base);
      else scene.previewBase(key, base);
    },
  });
  onFrame(() => moving && gizmo.follow());
  const setMoving = (on: boolean) => {
    moving = on && !piloting();
    moveButton.classList.toggle('on', moving);
    moveButton.hidden = list.fields.hidden = units.hidden = piloting();
    gizmo.show(moving ? activeKey(scene) : null);
  };
  moveButton.addEventListener('click', () => setMoving(!moving));

  const open = (on: boolean) => {
    panel.hidden = !on;
    button.classList.toggle('on', on);
    button.setAttribute('aria-expanded', String(on));
    if (!on) {
      setMoving(false);
      picker.el.hidden = true;
    }
  };
  button.addEventListener('click', () => open(panel.hidden !== false));
  // On desktop the open panel covers the stage's top right, where added robots stand; with one robot the view stays put.
  const updateInset = () => {
    const on = !panel.hidden && !document.documentElement.classList.contains('mobile') && scene.robots().length > 1;
    const canvas = stage.renderer.domElement.getBoundingClientRect();
    scene.inset(on ? Math.max(0, canvas.right - panel.getBoundingClientRect().left + 8) : 0);
  };
  // The tool cluster also hides the panel when another of its popovers opens.
  new MutationObserver(updateInset).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('resize', updateInset);
  // The stage stays usable while the list is open: dragging the arrows and clicking robots happen there.
  addEventListener('pointerdown', (e) => {
    const t = e.target as Node;
    if (!panel.hidden && !panel.contains(t) && !button.contains(t) && t !== stage.renderer.domElement) open(false);
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || panel.hidden) return;
    if (panel.contains(document.activeElement)) button.focus();
    open(false);
  });

  const render = () => {
    const robots = scene.robots();
    count.textContent = `${robots.length} / ${scene.cap()}`;
    picker.addButton.disabled = robots.length >= scene.cap();
    list.render(robots);
    status.render();
    if (moving) gizmo.show(activeKey(scene));
    if (!picker.el.hidden) picker.render();
    updateInset();
  };
  scene.onChange(render);
  scene.onStatus(status.render);
  store.on(['library'], render);
  store.on(['mode'], () => setMoving(moving));
  render();

  // A click (not a drag) on another robot takes control of it.
  const canvas = stage.renderer.domElement;
  let down: [number, number] | null = null;
  canvas.addEventListener('pointerdown', (e) => (down = gizmo.busy ? null : [e.clientX, e.clientY]));
  canvas.addEventListener('pointerup', (e) => {
    const click = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 4;
    down = null;
    if (!click || scene.robots().length < 2) return;
    const key = scene.robotAt(e.clientX, e.clientY);
    if (key && key !== activeKey(scene)) scene.activate(key);
  });
}
