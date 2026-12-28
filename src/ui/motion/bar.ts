/** One-click motions for the loaded robot: preset chips, play/pause, speed, and size. */
import { isPlaying, plays, takes } from '../../app/site/work/duty';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import type { MotionPreset } from '../../core/motion/types';
import { h, replace } from '../dom/h';

function slider(label: string, min: number, max: number, onInput: (v: number) => void) {
  const input = h('input', { type: 'range', min: String(min), max: String(max), step: '0.05', style: 'width:80px' });
  const out = h('span.mono.mu', { style: 'font-size:10.5px;width:34px' });
  input.addEventListener('input', () => onInput(Number(input.value)));
  return {
    el: h('label.row', { style: 'gap:4px' }, h('span.cap.mu', {}, label), input, out),
    show(v: number) {
      input.value = String(v);
      out.textContent = `${v.toFixed(2)}×`;
    },
  };
}

export function mountMotionBar(el: HTMLElement, store: Store<StudioState>, presets: () => MotionPreset[]): void {
  const bar = h('div.toolbar.motion-bar');
  el.prepend(bar);
  const chips = h('div.seg');
  const play = h('button.tb');
  play.addEventListener('click', () => plays(store, 'motion'));
  const speed = slider('Speed', 0.25, 2, (v) => store.set({ motion: { ...store.state.motion, speed: v } }));
  const size = slider('Size', 0.25, 1.75, (v) => store.set({ motion: { ...store.state.motion, size: v } }));
  const render = (s: StudioState) => {
    const list = presets();
    bar.style.display = list.length && (s.mode === 'pose' || s.mode === 'motion') ? '' : 'none';
    replace(chips, ...list.map((p) => h('button.tb', {
      class: s.mode === 'motion' && s.motion.preset === p.id ? 'on' : '',
      title: p.hint,
      onclick: () => {
        takes(store);
        store.set({ mode: 'motion', playing: true, time: 0, motion: { ...store.state.motion, preset: p.id } });
      },
    }, p.label)));
    const active = s.mode === 'motion' && !!s.motion.preset;
    play.textContent = active && isPlaying(s) ? '❚❚' : '▶';
    play.disabled = !active;
    speed.show(s.motion.speed);
    size.show(s.motion.size);
  };
  bar.append(h('span.cap', {}, 'Motion'), chips, play, h('div.row', {}, speed.el, size.el));
  store.on(['sessionVersion', 'mode', 'motion', 'playing', 'duty'], render);
  render(store.state);
}
