/** What the Pilot bar has for an arm, bolted down or on a robot that drives: its keys, its buttons and what it is up to. */
import { h } from '../dom/h';
import { key } from './key';
import type { ArmReadout, PilotView } from './view';

const button = (code: string, label: string, title: string, onclick: () => void, on = false) =>
  h('button.tb', { class: on ? 'on' : '', title: `${title} (${code})`, onclick }, h('kbd', {}, code), ` ${label}`);

/** `rides`: on a robot that drives, where home is the pose to drive in. */
export function armButtons(arm: ArmReadout, view: PilotView, rides: boolean): (HTMLElement | null)[] {
  return [
    arm.runs ? button('Space', arm.running ? 'Stop' : arm.runs, 'Start or stop the tool', () => view.armGrip?.(), arm.running) : null,
    arm.grips ? button('Space', arm.closed ? 'Release' : 'Grip', 'Close on the part between the jaws, or let go', () => view.armGrip?.(), arm.closed) : null,
    arm.holds ? button('T', arm.down ? 'Turn' : 'Tool down', arm.down ? 'Turn the tool square to a part, or a quarter round' : 'Turn the tool to point straight down', () => view.armDown?.()) : null,
    rides ? button('R', 'Fold', 'Back to the home pose, for driving', () => view.armHome?.()) : button('R', 'Home', 'Back to the home pose', () => view.armHome?.()),
    arm.arms > 1 ? button('Tab', 'Other arm', 'Steer the other arm', () => view.armNext?.()) : null,
  ];
}

/** The line for the arm on a robot that drives. */
export const armRow = (arm: ArmReadout, view: PilotView): HTMLElement[] => [
  h('span.cap', {}, 'Arm'),
  h('div.row', { style: 'gap:10px' }, key('I K', 'away, back'), key('J L', 'left, right'), key('U O', 'up, down')),
  h('div.seg', {}, ...armButtons(arm, view, true)),
];

/** What it holds or lacks; `hint` when there is nothing to say of that. */
export function armNote(arm: ArmReadout, hint: string, rides: boolean): string {
  const none = arm.built ? ['No steel parts in reach', 'No parts in reach'] : ['No steel parts here: choose Machining under the gear', 'Nothing loose here: choose a setting under the gear'];
  const bare = arm.grips && !arm.loose ? none[arm.steel ? 0 : 1] : null;
  if (arm.running && arm.far) return 'Bring the tip down to a surface';
  if (arm.holding) return arm.why || `Holding the ${arm.holding.toLowerCase()}`;
  if (arm.closed) return arm.why || (rides && bare) || (arm.steel ? 'It only holds steel: bring it to a steel part' : 'Closed on nothing: bring it to a part');
  // One that drives has more to do than to grip.
  return (!rides && bare) || hint;
}
