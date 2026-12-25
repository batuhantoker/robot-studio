/**
 * Pilot on a touch screen: a stick at the bottom left of the stage drives (up and down) and turns or steers
 * (left and right), beside it a run toggle and, for legs and mecanum wheels, two buttons for going sideways. An arm
 * that is driven about has a stick of its own at the bottom right, for its tool. Shown only for touch, only in Pilot.
 */
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import { h, replace } from '../dom/h';
import { heldButton, thumbStick } from './stick';

export interface PilotPadView {
  available(): boolean;
  kind(): 'legs' | 'wheels' | 'arm' | 'flight' | null;
  sideways(): boolean;
  steer(x: number, y: number): void;
  sideStep(v: number): void;
  armState(): object | null;
  nudge(dir: [number, number, number] | null): void;
  running: boolean;
  onChange(fn: () => void): void;
}

const touchFirst = () => document.documentElement.classList.contains('mobile') || matchMedia('(pointer: coarse)').matches;

export function mountPilotPad(stage: HTMLElement, store: Store<StudioState>, view: PilotPadView): void {
  const drive = thumbStick('Drag to drive and turn', (x, y) => view.steer(x, y));
  const side = h('div.pilot-pad-buttons');
  const left = h('div.pilot-touch', { style: 'display:none' }, drive.el, side);

  const ask = { away: 0, left: 0, up: 0 };
  const nudge = (part: Partial<typeof ask>) => {
    Object.assign(ask, part);
    view.nudge(ask.away || ask.left || ask.up ? [ask.away, ask.left, ask.up] : null);
  };
  const tool = thumbStick('Drag to move the tool', (x, y) => nudge({ away: y, left: -x }));
  const lift = (up: number) => nudge({ up });
  const right = h('div.pilot-touch.tool', { style: 'display:none' },
    h('div.pilot-pad-buttons', {}, heldButton('▲', 'Raise the tool', 1, lift), heldButton('▼', 'Lower the tool', -1, lift)), tool.el);
  stage.append(left, right);

  // Just above the stage's bottom dock where it reaches under them; a short landscape stage keeps them on screen.
  const place = () => {
    const dock = (stage.querySelector('.hud.bottom') ?? document.querySelector('.pilot-bar')?.parentElement) as HTMLElement | null;
    const s = stage.getBoundingClientRect(), d = dock?.getBoundingClientRect();
    for (const pad of [left, right]) {
      const clear = !d?.height || (pad === right && d.right < s.right - pad.offsetWidth - 12), above = clear ? 12 : s.bottom - d.top + 12;
      pad.style.bottom = `${Math.max(12, Math.min(above, s.height - pad.offsetHeight - 64))}px`;
    }
  };
  const watch = new ResizeObserver(place);
  let shown = '';
  const render = () => {
    const on = store.state.mode === 'pilot' && view.available() && !!view.kind() && touchFirst();
    const both = on && view.kind() !== 'arm' && !!view.armState();
    left.style.display = on ? '' : 'none';
    right.style.display = both ? '' : 'none';
    left.classList.toggle('two', both);
    right.classList.toggle('two', both);
    if (!both) tool.drop();
    const dock = stage.querySelector('.hud.bottom') ?? document.querySelector('.pilot-bar');
    if (on && dock) {
      watch.observe(dock);
      watch.observe(stage);
      place();
    }
    if (!on) {
      drive.drop();
      view.sideStep(0);
      return;
    }
    // Made anew under a finger, a held button would let go.
    const what = `${view.kind()} ${view.running}`;
    if (what === shown) return;
    shown = what;
    const hold = (label: string, title: string, v: number) => heldButton(label, title, v, (x) => view.sideStep(x));
    replace(side,
      h('button.tb', { class: view.running ? 'on' : '', title: 'Run: full speed', onclick: () => (view.running = !view.running) }, 'Run'),
      ...(view.sideways() ? [hold('◀', 'To the left', 1), hold('▶', 'To the right', -1)] : []),
      ...(view.kind() === 'arm' ? [hold('▲', 'Raise the tool', -1), hold('▼', 'Lower the tool', 1)] : []),
      ...(view.kind() === 'flight' ? [hold('▲', 'Climb', -1), hold('▼', 'Descend', 1)] : []));
  };
  store.on(['mode', 'sessionVersion'], render);
  view.onChange(render);
  addEventListener('resize', render);
  render();
}
