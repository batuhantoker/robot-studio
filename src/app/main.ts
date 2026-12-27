import { inject } from '@vercel/analytics';
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono';
import 'katex/dist/katex.min.css';
import '@/ui/styles/base.css';
import '@/ui/styles/layout.css';
import '@/ui/styles/panels.css';
import '@/ui/styles/controls.css';
import '@/ui/styles/library.css';
import '@/ui/styles/built/panel.css';
import '@/ui/styles/built/parts.css';
import '@/ui/styles/built/purpose.css';
import '@/ui/styles/stage.css';
import '@/ui/styles/site/panel.css';
import '@/ui/styles/site/frame.css';
import '@/ui/styles/site/picked.css';
import '@/ui/styles/site/edit.css';
import '@/ui/styles/site/problems.css';
import '@/ui/styles/site/run.css';
import '@/ui/styles/site/compare.css';
import '@/ui/styles/site/share.css';
import '@/ui/styles/site/list.css';
import '@/ui/styles/fold.css';
import '@/ui/styles/graphs.css';
import '@/ui/styles/mobile/shell.css';
import '@/ui/styles/mobile/stage.css';
import '@/ui/styles/mobile/built.css';
import '@/ui/styles/mobile/site.css';
import '@/ui/styles/guide.css';
import '@/ui/styles/pilot.css';
import '@/ui/styles/lab.css';
import { preloadBake } from '@/cad/parts/castings/bake/store';
import { mujoco } from '@/physics/runtime/loader';
import { mountFolding } from '@/ui/shell/fold';
import { createLayout } from '@/ui/shell/layout';
import { mountMobileDock } from '@/ui/shell/mobile/dock';
import { initialState } from './bootstrap/initial-state';
import { mountPanels } from './bootstrap/mount-panels';
import { catalog, loadCatalog } from './library/catalog';
import { settleTool } from './library/edit/tools';
import { bindAddress } from './library/link/address';
import { openStage, showArrival, takeStage } from './site/link/arrival';
import { bindScene } from './stage/scene';
import { saveScene } from './stage/storage';
import { Store } from './state/store';
import { Studio } from './studio/studio';

// The first robot can't do without it, and it is the most to load. Who needs it hears of a failure.
mujoco().catch(() => {});
// Before the statistics, which send the whole address: a stage in it is nobody else's business.
const link = takeStage();
// Vite has no process.env in the browser, so the package can't tell dev from prod itself.
inject({ mode: import.meta.env.DEV ? 'development' : 'production', beforeSend: (e) => ({ ...e, url: e.url.split('#')[0] }) });

const list = await loadCatalog(), sent = link === null ? null : await openStage(link, list);
const store = new Store(initialState(list, sent)), { draft } = store.state;
if (draft) void preloadBake(draft);
bindScene(store);
bindAddress(store);
for (const [arm, tool] of sent?.tools ?? []) settleTool(store, arm, tool);
// What the robot in control does changes every frame, so it is saved on the way out.
document.addEventListener('visibilitychange', () => document.hidden && saveScene(store.state));
const layout = createLayout(document.getElementById('app')!);
const studio = new Studio(layout.stage, store, catalog, layout.setLoading);
const desk = mountPanels(layout, studio);
mountFolding(layout);
// Before the dock hears of it, whose sheet would cover the stage on a phone.
if (sent) store.set({ mode: 'stage' });
mountMobileDock(layout, store);
await studio.activate(!store.state.q.length, true, true);
if (link !== null) showArrival(sent, desk);
Object.assign(window, { studio });
