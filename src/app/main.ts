import { inject } from '@vercel/analytics';
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono';
import 'katex/dist/katex.min.css';
import '@/ui/styles/base.css';
import '@/ui/styles/layout.css';
import '@/ui/styles/panels.css';
import '@/ui/styles/controls.css';
import '@/ui/styles/library.css';
import '@/ui/styles/built.css';
import '@/ui/styles/built-parts.css';
import '@/ui/styles/built-purpose.css';
import '@/ui/styles/stage.css';
import '@/ui/styles/fold.css';
import '@/ui/styles/graphs.css';
import '@/ui/styles/mobile/shell.css';
import '@/ui/styles/mobile/stage.css';
import '@/ui/styles/mobile/built.css';
import '@/ui/styles/guide.css';
import '@/ui/styles/pilot.css';
import '@/ui/styles/lab.css';
import { mountFolding } from '@/ui/shell/fold';
import { createLayout } from '@/ui/shell/layout';
import { mountMobileDock } from '@/ui/shell/mobile/dock';
import { initialState } from './bootstrap/initial-state';
import { mountPanels } from './bootstrap/mount-panels';
import { catalog, loadCatalog } from './library/catalog';
import { bindAddress } from './library/link/address';
import { bindScene } from './stage/scene';
import { saveScene } from './stage/storage';
import { Store } from './state/store';
import { Studio } from './studio/studio';

// Vite has no process.env in the browser, so the package can't tell dev from prod itself.
inject({ mode: import.meta.env.DEV ? 'development' : 'production' });

const store = new Store(initialState(await loadCatalog()));
bindScene(store);
bindAddress(store);
// What the robot in control does changes every frame, so it is saved on the way out.
document.addEventListener('visibilitychange', () => document.hidden && saveScene(store.state));
const layout = createLayout(document.getElementById('app')!);
const studio = new Studio(layout.stage, store, catalog, layout.setLoading);
mountPanels(layout, studio);
mountFolding(layout);
mountMobileDock(layout, store);
await studio.activate(!store.state.q.length, true, true);
Object.assign(window, { studio });
