/** Open a panel tab from anywhere: a side panel on desktop, a bottom sheet on phones. */
export type PanelTab = 'robots' | 'build' | 'stage' | 'live' | 'math' | 'analysis';
/** `settings`, of what is picked on the stage, are the foot of the Stage tab; on phones they get the sheet to themselves. */
export type Shown = PanelTab | 'settings';

const EVENT = 'studio:reveal';

export const reveal = (what: Shown): void => void dispatchEvent(new CustomEvent<Shown>(EVENT, { detail: what }));

export function onReveal(fn: (tab: PanelTab, settings: boolean) => void): void {
  addEventListener(EVENT, (e) => {
    const what = (e as CustomEvent<Shown>).detail;
    fn(what === 'settings' ? 'stage' : what, what === 'settings');
  });
}

export const sideOf = (tab: PanelTab): 'left' | 'right' => (tab === 'robots' || tab === 'build' || tab === 'stage' ? 'left' : 'right');

const making: (() => void)[] = [];

/** On a phone the open sheet goes away, for something on the stage that needs all of it. */
export const makeRoom = (): void => making.forEach((fn) => fn());
export const onMakeRoom = (fn: () => void): void => void making.push(fn);
