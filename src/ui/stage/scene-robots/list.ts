/** The robots standing on the stage, a row each; the one in control also shows where it stands, in numbers. */
import type { Base } from '../../../scene/overlays/handles/base-gizmo';
import { h } from '../../dom/h';
import { numberInput } from '../../widgets/fields';
import { type SceneControls, type SceneRobotView, activeKey } from './controls';

const MM = { scale: 1000, step: 10 }, DEG = { scale: 180 / Math.PI, step: 5 };
const FIELDS = [['x', 'X', MM], ['y', 'Y', MM], ['yaw', 'Yaw', DEG]] as const;

export function robotList(scene: SceneControls) {
  const list = h('div.scene-list');
  const rows = new Map<string, ReturnType<typeof makeRow>>();
  const makeRow = (key: string) => {
    const name = h('b'), status = h('small');
    const main = h('button.robot-main', {}, name, status);
    const remove = h('button.scene-remove', { title: 'Remove from the stage', onclick: (e: Event) => (e.stopPropagation(), scene.remove(key)) }, '×');
    const el = h('div.scene-robot', { dataset: { key } },
      h('div.scene-robot-head', { onclick: () => key !== activeKey(scene) && scene.activate(key) }, main, remove));
    return { el, main, name, status, remove };
  };
  const place = (patch: Partial<Base>) => {
    const r = scene.robots().find((x) => x.active);
    if (r) scene.setBase(r.key, { ...r.base, ...patch });
  };
  const inputs = FIELDS.map(([k, , unit]) => numberInput(0, (v) => place({ [k]: v }), unit));
  const fields = h('div.scene-base', {}, ...FIELDS.map(([, label], i) => h('label', {}, label, inputs[i])));
  // Rows and fields are kept and brought up to date: new ones would drop the keyboard's focus.
  const render = (robots: SceneRobotView[]) => {
    for (const [key, row] of rows) {
      if (robots.some((r) => r.key === key)) continue;
      row.el.remove();
      rows.delete(key);
    }
    robots.forEach((r, i) => {
      const row = rows.get(r.key) ?? makeRow(r.key);
      rows.set(r.key, row);
      if (list.children[i] !== row.el) list.insertBefore(row.el, list.children[i] ?? null);
      row.el.classList.toggle('on', r.active);
      row.name.textContent = r.name;
      row.main.title = r.active ? 'The robot you control' : 'Control this robot';
      row.main.setAttribute('aria-current', String(r.active));
      row.remove.hidden = robots.length < 2;
      row.remove.setAttribute('aria-label', `Remove ${r.name}`);
      if (!r.active) return;
      if (fields.parentElement !== row.el) row.el.append(fields);
      FIELDS.forEach(([k, , unit], n) => {
        if (inputs[n] !== document.activeElement) inputs[n].value = String(Math.round(r.base[k] * unit.scale));
      });
    });
  };
  return { el: list, rows, fields, render };
}
