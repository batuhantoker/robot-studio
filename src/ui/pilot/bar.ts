/** Pilot controls: the keys, the camera, how fast the robot is going, (humanoids) the hands, (fixed arms) the tool, and (aircraft) the flight. */
import type { LiveBus } from '../../app/live/bus';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import { h, replace } from '../dom/h';

export interface PilotView {
  available(): boolean;
  kind(): 'legs' | 'wheels' | 'arm' | 'flight' | null;
  /** Legs that end in wheels can do either. */
  drives?(): ('legs' | 'wheels')[];
  setDrive?(drive: 'legs' | 'wheels'): void;
  camera: 'chase' | 'pov';
  toggleCamera(): void;
  speed(): number;
  pose: { yaw: number };
  onChange(fn: () => void): void;
  /** Hand moves (humanoids), the one playing, whether something stands in the way, and the contact when it is a robot. */
  actions?(): { id: string; label: string }[];
  play?(id: string): void;
  playing?(): string | null;
  blocked?: boolean;
  blockedBy?: string | null;
  /** Direct hand control (humanoids): which hand, its grip, and what it holds. */
  handState?(): { side: 0 | 1; closed: boolean; fingers: boolean; holding: string | null; moved: boolean } | null;
  setHand?(side: 0 | 1): void;
  toggleGrip?(): void;
  restHands?(): void;
  nudge?(dir: [number, number, number] | null): void;
  /** Steering a fixed arm's tool. */
  armState?(): { grips: boolean; closed: boolean; holding: string | null; loose: boolean; holds: boolean; arms: number; stop: string | null; dragging: boolean; base: boolean } | null;
  armGrip?(): void;
  armHome?(): void;
  armDown?(): void;
  armNext?(): void;
  /** Flying an aerial robot. */
  flightState?(): FlightReadout | null;
  flightRestart?(): void;
  flightTakeOff?(): void;
}

export interface FlightReadout {
  wing: boolean;
  camera: 'chase' | 'onboard';
  speed: number;
  height: number;
  heading: number;
  throttle: number | null;
  phase: 'grounded' | 'lifting' | 'landing' | 'flying';
  gate: number;
  gates: number;
  lap: number | null;
  last: number | null;
  best: number | null;
  note: string | null;
}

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

const key = (keys: string, what: string) => h('span.pilot-key', {}, ...keys.split(' ').map((k) => h('kbd', {}, k)), h('span.mu', {}, what));

export function mountPilotBar(el: HTMLElement, store: Store<StudioState>, view: PilotView, bus: LiveBus): void {
  const bar = h('div.toolbar.pilot-bar');
  el.prepend(bar);
  const keys = h('div.row', { style: 'gap:10px' });
  const cams = h('div.seg');
  const drives = h('div.seg', { title: 'Roll on the wheels, or lock them and walk' });
  const moves = h('div.seg.pilot-moves');
  // Its own card in the dock: inside the bar it would trail off the end of a phone's sideways scroll.
  const handsRow = h('div.toolbar.pilot-hands', { style: 'display:none' });
  let handsOpen = false;
  const readout = h('span.mono', { style: 'font-size:11px;min-width:118px' });
  const note = h('span.mu.pilot-note', { style: 'font-size:11px' });
  // On phones the bar wraps here: moves on the first line, camera and readout on the second.
  bar.append(h('span.cap', {}, 'Pilot'), drives, keys, moves, h('span.pilot-break'), cams, readout, note);
  bar.before(handsRow);
  let hint = '';
  const render = () => {
    const s = store.state;
    bar.style.display = s.mode === 'pilot' ? '' : 'none';
    if (s.mode !== 'pilot') {
      handsRow.style.display = 'none';
      return;
    }
    const kind = view.kind();
    if (!view.available() || !kind) {
      replace(keys);
      replace(drives);
      replace(cams);
      replace(moves);
      replace(handsRow);
      note.textContent = 'Pilot needs an arm to steer, legs or wheels to drive on, or rotors to fly.';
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
    const arm = view.armState?.() ?? null;
    cams.style.display = arm ? 'none' : '';
    if (arm) {
      replace(drives);
      drives.style.display = 'none';
      replace(cams);
      handsRow.style.display = 'none';
      replace(keys, key('W S', 'away, back'), key('A D', 'left, right'), key('Q E', 'down, up'),
        ...(arm.base ? [key('↑ ↓', 'drive'), key('← →', 'turn'), key('Z X', 'sideways')] : []), key('⇧', 'faster'));
      replace(moves,
        arm.grips ? h('button.tb', { class: arm.closed ? 'on' : '', title: 'Close on the part between the jaws, or let go (Space)', onclick: () => view.armGrip?.() }, h('kbd', {}, 'Space'), ' ', arm.closed ? 'Release' : 'Grip') : null,
        arm.holds ? h('button.tb', { title: 'Turn the tool to point straight down (T)', onclick: () => view.armDown?.() }, h('kbd', {}, 'T'), ' Tool down') : null,
        h('button.tb', { title: 'Back to the home pose (R)', onclick: () => view.armHome?.() }, h('kbd', {}, 'R'), ' Home'),
        arm.arms > 1 ? h('button.tb', { title: 'Steer the other arm (Tab)', onclick: () => view.armNext?.() }, h('kbd', {}, 'Tab'), ' Other arm') : null);
      hint = 'Drag the tool · wheel or Shift-drag for depth';
      tick();
      return;
    }
    const choices = view.drives?.() ?? [];
    drives.style.display = choices.length > 1 ? '' : 'none';
    replace(drives, ...choices.map((d) => h('button.tb', { class: kind === d ? 'on' : '', onclick: () => view.setDrive?.(d) }, d === 'wheels' ? 'Wheels' : 'Legs')));
    replace(keys, key('W S', 'drive'), key('A D', kind === 'wheels' ? 'steer' : 'turn'), kind === 'legs' ? key('Q E', 'side step') : null, key('⇧', 'faster'), key('C', 'camera'));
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
      replace(handsRow,
        h('div.seg', {}, ...(['Left', 'Right'] as const).map((label, i) => h('button.tb', {
          class: hs.side === i ? 'on' : '', title: 'Which hand the pad moves (Tab)', onclick: () => view.setHand?.(i as 0 | 1),
        }, label))),
        h('div.seg', {},
          holdButton('↑', 'Reach forward (I)', [1, 0, 0], view), holdButton('↓', 'Draw back (K)', [-1, 0, 0], view),
          holdButton('←', 'Move left (J)', [0, 1, 0], view), holdButton('→', 'Move right (L)', [0, -1, 0], view),
          holdButton('⤒', 'Raise (U)', [0, 0, 1], view), holdButton('⤓', 'Lower (O)', [0, 0, -1], view)),
        h('button.tb', { class: hs.closed ? 'on' : '', title: hs.fingers ? 'Close the hand on what it touches, or let go (Space)' : 'No fingers on this arm: it holds what it is pressed to, or lets go (Space)', onclick: () => view.toggleGrip?.() },
          hs.closed ? 'Release' : hs.fingers ? 'Grip' : 'Hold'),
        h('button.tb', { title: 'Hands back to walking (R)', onclick: () => view.restHands?.() }, 'Rest'),
        h('span.mu', { style: 'font-size:11px' }, hs.holding ? `Holding the ${hs.holding.toLowerCase()}` : hs.closed ? 'Closed on nothing: move it onto a part' : 'Bring the hand to a part and grip'),
        key('I J K L U O', 'hand'), key('Tab', 'other hand'), key('Space', hs.fingers ? 'grip' : 'hold'));
    }
    hint = view.camera === 'pov' ? 'Drag, or click to take the mouse, to turn and look · Esc frees it' : 'Drag to look around';
    tick();
  };
  const tick = () => {
    if (store.state.mode !== 'pilot') return;
    const flight = view.flightState?.() ?? null;
    if (flight) {
      const head = `${flight.speed.toFixed(1)} m/s · ${flight.height < 10 ? flight.height.toFixed(1) : flight.height.toFixed(0)} m`;
      readout.textContent = flight.throttle !== null ? `${head} · ${Math.round(flight.throttle * 100)}% thr` : `${head} · ${flight.heading.toFixed(0).padStart(3, '0')}°`;
      const down = flight.wing ? 'On the ground · W for power to take off' : 'On the pad · E or Space to take off';
      note.textContent = flight.note ?? (flight.phase === 'grounded' ? down : courseLine(flight));
      note.classList.toggle('accent', !!flight.note);
      return;
    }
    const deg = ((((view.pose.yaw * 180) / Math.PI) % 360) + 360) % 360;
    const arm = view.armState?.() ?? null;
    readout.textContent = arm ? `${view.speed().toFixed(2)} m/s` : `${view.speed().toFixed(2)} m/s · ${deg.toFixed(0).padStart(3, ' ')}°`;
    const held = arm?.holding ? `Holding the ${arm.holding.toLowerCase()}` : arm?.closed ? 'Closed on nothing: bring it to a part' : arm?.grips && !arm.loose ? 'Nothing loose here: choose a setting under the gear' : hint;
    note.textContent = arm ? arm.stop ?? held : view.blocked ? `${view.blockedBy ?? 'Something is in the way'} · back off or turn` : hint;
    note.classList.toggle('accent', arm ? !!arm.stop : !!view.blocked);
  };
  store.on(['mode', 'sessionVersion'], render);
  view.onChange(render);
  bus.on(tick, 12);
  render();
}
