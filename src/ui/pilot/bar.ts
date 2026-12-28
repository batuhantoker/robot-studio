/** Pilot controls: the keys, the camera, how fast the robot is going, (humanoids) the hands, (arms) the tool, and (aircraft) the flight. */
import type { LiveBus } from '../../app/state/live/bus';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import { h, replace } from '../dom/h';
import { armButtons, armNote, armRow } from './arm';
import { handWords } from './hands';
import { key } from './key';
import type { FlightReadout, PilotView } from './view';

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

/** Where the course stands: the gate to fly through next, the lap running, the last and best laps. */
function courseLine(f: FlightReadout): string {
  const laps = f.last !== null ? ` · last ${clock(f.last)}${f.best !== null && f.best < f.last ? ` · best ${clock(f.best)}` : ''}` : '';
  if (f.lap === null) return `Fly through the red ring to start a lap${laps}`;
  return `Gate ${f.gate === 0 ? f.gates : f.gate} of ${f.gates} · ${clock(f.lap)}${laps}`;
}

/** A button that nudges the hand while held down (mouse or touch). */
function holdButton(label: string, title: string, dir: [number, number, number], view: PilotView): HTMLElement {
  const b = h('button.tb.pilot-pad', { title }, label);
  const stop = () => view.nudge?.(null);
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    view.nudge?.(dir);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, stop);
  return b;
}

export function mountPilotBar(el: HTMLElement, store: Store<StudioState>, view: PilotView, bus: LiveBus): void {
  const bar = h('div.toolbar.pilot-bar');
  el.prepend(bar);
  const keys = h('div.row', { style: 'gap:10px' });
  const cams = h('div.seg');
  const drives = h('div.seg', { title: 'Roll on the wheels, or lock them and walk' });
  const moves = h('div.seg.pilot-moves');
  const arms = h('div.row.pilot-arm');
  // Its own card in the dock: inside the bar it would trail off the end of a phone's sideways scroll.
  const handsRow = h('div.toolbar.pilot-hands', { style: 'display:none' });
  const handNote = h('span.mu', { style: 'font-size:11px' });
  let handsOpen = false;
  const readout = h('span.mono', { style: 'font-size:11px;min-width:118px' });
  const note = h('span.mu.pilot-note', { style: 'font-size:11px' });
  // On phones the bar wraps here: moves on the first line, camera and readout on the second.
  bar.append(h('span.cap', {}, 'Pilot'), drives, keys, moves, h('span.pilot-break'), cams, arms, readout, note);
  bar.before(handsRow);
  let hint = '', armShown = '';
  const render = () => {
    const s = store.state;
    bar.style.display = s.mode === 'pilot' ? '' : 'none';
    if (s.mode !== 'pilot') {
      handsRow.style.display = 'none';
      return;
    }
    const kind = view.kind(), arm = view.armState?.() ?? null, rides = !!arm && kind !== 'arm';
    bar.classList.toggle('rides', rides);
    // Made anew between press and release, a button would miss its click.
    const what = arm && rides ? [arm.grips, arm.closed, arm.runs, arm.running, arm.holds, arm.down, arm.arms].join() : '';
    if (what !== armShown) replace(arms, ...(arm && rides ? armRow(arm, view) : []));
    armShown = what;
    if (!view.available() || !kind) {
      const works = view.available() && s.duty === 'on';
      replace(keys, works ? key('W A S D', 'take it over') : null);
      replace(drives);
      replace(cams);
      replace(moves);
      replace(handsRow);
      readout.textContent = '';
      note.textContent = works ? 'With what it holds' : 'Pilot needs an arm to steer, legs or wheels to drive on, or rotors to fly.';
      note.classList.remove('accent');
      return;
    }
    const flight = view.flightState?.() ?? null;
    if (flight) {
      replace(drives);
      drives.style.display = 'none';
      handsRow.style.display = 'none';
      cams.style.display = '';
      replace(keys, ...(flight.wing
        ? [key('W S', 'throttle'), key('A D', 'bank'), key('E Q', 'climb, dive'), key('⇧', 'harder'), key('C', 'camera')]
        : [key('W S', 'ahead, back'), key('A D', 'turn'), key('E Q', 'up, down'), key('← →', 'slide'), key('⇧', 'faster'), key('C', 'camera')]));
      const grounded = flight.phase === 'grounded' || flight.phase === 'landing';
      replace(moves,
        flight.wing ? null : h('button.tb', { title: grounded ? 'Lift off to hover (Space)' : 'Come straight down and land (Space)', onclick: () => view.flightTakeOff?.() }, h('kbd', {}, 'Space'), grounded ? ' Take off' : ' Land'),
        h('button.tb', { title: 'Back to the start (R)', onclick: () => view.flightRestart?.() }, h('kbd', {}, 'R'), ' Restart'));
      replace(cams, ...(['chase', 'onboard'] as const).map((c) => h('button.tb', {
        class: flight.camera === c ? 'on' : '',
        onclick: () => flight.camera !== c && view.toggleCamera(),
      }, c === 'chase' ? 'Chase' : 'On board')));
      hint = 'Drag to look around · wheel to zoom';
      tick();
      return;
    }
    cams.style.display = kind === 'arm' ? 'none' : '';
    if (arm && !rides) {
      replace(drives);
      drives.style.display = 'none';
      replace(cams);
      handsRow.style.display = 'none';
      replace(keys, key('W S', 'away, back'), key('A D', 'left, right'), key('Q E', 'down, up'),
        ...(arm.base ? [key('↑ ↓', 'drive'), key('← →', 'turn'), key('Z X', 'sideways')] : []), key('⇧', 'faster'));
      replace(moves, ...armButtons(arm, view, false));
      hint = 'Drag the tool · wheel or Shift-drag for depth';
      tick();
      return;
    }
    const choices = view.drives?.() ?? [];
    drives.style.display = choices.length > 1 ? '' : 'none';
    replace(drives, ...choices.map((d) => h('button.tb', { class: kind === d ? 'on' : '', onclick: () => view.setDrive?.(d) }, d === 'wheels' ? 'Wheels' : 'Legs')));
    replace(keys, key('W S', 'drive'), key('A D', kind === 'wheels' ? 'steer' : 'turn'), view.sideways?.() ? key('Q E', kind === 'legs' ? 'side step' : 'sideways') : null, key('⇧', 'faster'), key('C', 'camera'));
    replace(cams, ...(['chase', 'pov'] as const).map((c) => h('button.tb', {
      class: view.camera === c ? 'on' : '',
      onclick: () => view.camera !== c && view.toggleCamera(),
    }, c === 'chase' ? 'Follow' : 'Look out')));
    const hs = view.handState?.() ?? null;
    replace(moves, ...(view.actions?.() ?? []).map((a, i) => h('button.tb', {
      class: view.playing?.() === a.id ? 'on' : '',
      title: `${a.label} (key ${i + 1})`,
      onclick: () => view.play?.(a.id),
    }, h('kbd', {}, String(i + 1)), ' ', a.label)), ...(hs ? [h('button.tb', {
      class: handsOpen ? 'on' : '',
      title: 'Move a hand yourself and grip with it',
      onclick: () => ((handsOpen = !handsOpen), render()),
    }, 'Hands')] : []));
    handsRow.style.display = hs && handsOpen ? '' : 'none';
    if (hs) {
      const hand = handWords(hs);
      replace(handsRow,
        h('div.seg', {}, ...(['Left', 'Right'] as const).map((label, i) => h('button.tb', {
          class: hs.side === i ? 'on' : '', title: 'Which hand the pad moves (Tab)', onclick: () => view.setHand?.(i as 0 | 1),
        }, label))),
        h('div.seg', {},
          holdButton('↑', 'Reach forward (I)', [1, 0, 0], view), holdButton('↓', 'Draw back (K)', [-1, 0, 0], view),
          holdButton('←', 'Move left (J)', [0, 1, 0], view), holdButton('→', 'Move right (L)', [0, -1, 0], view),
          holdButton('⤒', 'Raise (U)', [0, 0, 1], view), holdButton('⤓', 'Lower (O)', [0, 0, -1], view)),
        h('button.tb', { class: hand.on ? 'on' : '', title: hand.title, onclick: () => view.toggleGrip?.() }, hand.label),
        h('button.tb', { title: 'Hands back to walking (R)', onclick: () => view.restHands?.() }, 'Rest'),
        handNote,
        key('I J K L U O', 'hand'), key('Tab', 'other hand'), key('Space', hand.does));
    }
    if (view.camera === 'pov') hint = rides ? 'Drag the tool · click beside it to look with the mouse · Esc frees it' : 'Drag, or click to take the mouse, to turn and look · Esc frees it';
    else hint = rides ? 'Drag the tool · wheel or Shift-drag for depth · drag beside it to look around' : 'Drag to look around';
    tick();
  };
  const tick = () => {
    if (store.state.mode !== 'pilot' || !view.kind()) return;
    const flight = view.flightState?.() ?? null;
    if (flight) {
      const head = `${flight.speed.toFixed(1)} m/s · ${flight.height < 10 ? flight.height.toFixed(1) : flight.height.toFixed(0)} m`;
      readout.textContent = flight.throttle !== null ? `${head} · ${Math.round(flight.throttle * 100)}% thr` : `${head} · ${flight.heading.toFixed(0).padStart(3, '0')}°`;
      const down = flight.wing ? 'On the ground · W for power to take off' : 'On the pad · E or Space to take off';
      note.textContent = flight.note ?? (flight.phase === 'grounded' ? down : courseLine(flight));
      note.classList.toggle('accent', !!flight.note);
      return;
    }
    const hs = view.handState?.() ?? null;
    if (hs) handNote.textContent = handWords(hs).note;
    const deg = ((((view.pose.yaw * 180) / Math.PI) % 360) + 360) % 360;
    const arm = view.armState?.() ?? null, drives = view.kind() !== 'arm';
    readout.textContent = drives ? `${view.speed().toFixed(2)} m/s · ${deg.toFixed(0).padStart(3, ' ')}°` : `${view.speed().toFixed(2)} m/s`;
    const stop = (arm?.holding && arm.why) || (arm?.stop ?? (drives && view.blocked ? `${view.blockedBy ?? 'Something is in the way'} · back off or turn` : null));
    note.textContent = stop ?? (arm ? armNote(arm, hint, drives) : hint);
    note.classList.toggle('accent', !!stop);
  };
  store.on(['mode', 'duty', 'sessionVersion'], render);
  view.onChange(render);
  bus.on(tick, 12);
  render();
}
