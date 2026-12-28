/** The Live tab: end effectors, focused-limb dexterity, and every joint; rebuilt per robot. */
import { randomFree } from '../../app/collision/jog';
import type { RobotSession } from '../../app/robots/session';
import { takes } from '../../app/site/work/duty';
import { stageNames, stopText } from '../../app/stage/names';
import { byHand, othersPlay } from '../../app/stage/others/parked';
import type { LiveBus } from '../../app/state/live/bus';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import { barsOf } from '../../core/motion/generators/double-pendulum';
import { isPendulum } from '../../core/robot/config/pendulum';
import { h, replace } from '../dom/h';
import { motorRows, randomMotors } from '../prosthetics/motors';
import { effectorTable } from './effectors';
import { energyReadout } from './energy';
import { jointRows } from './joints';
import { readouts } from './readouts';

export function mountLive(el: HTMLElement, store: Store<StudioState>, bus: LiveBus) {
  let rows: ReturnType<typeof jointRows> | null = null;
  const reads = readouts();
  let energy: ReturnType<typeof energyReadout> | null = null;
  const readsCap = h('span.cap');
  const readsHost = h('div');
  const effectors = effectorTable(store);
  const effectorSection = h('div.section', {}, h('header', {}, h('span.cap', {}, 'End effectors'), h('span.cap.mu', {}, 'click a limb to focus')), effectors.el);
  const jointsHost = h('div');
  const jointsCap = h('span.cap', {}, 'Joints');
  const jointsHint = h('span.cap.mu', {}, 'bar = |τ| / motor limit');
  const contactNote = h('p.note.accent');
  const random = () => {
    const s = bus.latest?.session;
    if (!s) return;
    takes(store);
    const draw = () => s.prosthesis ? randomMotors(s.prosthesis, store.state.q)
      : s.joints.map((j) => j.limits[0] + Math.random() * (j.limits[1] - j.limits[0]));
    store.set({ ...randomFree(s, store.state.q, draw), playing: othersPlay(store.state), mode: byHand(store.state.mode) });
  };
  const goHome = () => {
    if (!bus.latest) return;
    takes(store);
    store.set({ q: [...bus.latest.session.home], contact: null, playing: othersPlay(store.state), mode: byHand(store.state.mode) });
  };
  const note = () => {
    const c = bus.latest?.session.collision;
    const { stopped, contact, scene, library, activeKey } = store.state;
    const hit = stopped ? stopText(stopped, stageNames(scene, library), activeKey) : contact;
    const text = hit ? `Stopped at contact: ${hit}.`
      : c && !c.opts.self ? 'This model has no collision geometry, so only the floor stops it.' : '';
    contactNote.textContent = text;
    contactNote.style.display = text ? '' : 'none';
  };
  store.on(['stopped', 'contact', 'sessionVersion'], note);
  note();
  el.append(
    effectorSection,
    h('div.section', {}, h('header', {}, readsCap), readsHost),
    h('div.section', {}, h('header', {}, jointsCap, jointsHint), contactNote, jointsHost),
    h('div.section', {}, h('div.row', {},
      h('button.tb', { onclick: goHome }, 'Home'),
      h('button.tb', { onclick: random }, 'Random pose'))),
  );
  let current: RobotSession | null = null;
  // While the robot taken loads, all this still shows the one before it.
  store.on(['activeKey', 'activeId'], () => (el.inert = !bus.latest));
  bus.on((s) => {
    el.inert = false;
    if (s.session !== current) {
      current = s.session;
      const motors = s.session.prosthesis;
      rows = motors ? motorRows(s.session, motors, store) : jointRows(s.session, store);
      jointsCap.textContent = motors ? 'Motors' : 'Joints';
      jointsHint.textContent = motors ? 'each moves its linked joints' : 'bar = |τ| / motor limit';
      replace(jointsHost, rows.el);
      effectorSection.style.display = s.session.limbs.length > 1 ? '' : 'none';
      const spec = s.session.spec, bars = spec && isPendulum(spec) ? barsOf(spec) : null;
      energy = bars && energyReadout(bars);
      readsCap.textContent = energy ? 'Energy' : 'Dexterity · focused limb';
      replace(readsHost, (energy ?? reads).el);
      note();
    }
    rows?.update(s);
    (energy ?? reads).update(s);
    if (s.session.limbs.length > 1) effectors.update(s);
  }, 20);
}
