/** What the keys and a double click show of a stage that is being built. */
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { Store } from '@/app/state/store';
import { bindSiteViews, seeWork, viewCell, viewSite } from '@/app/site/place';
import type { Studio } from '@/app/studio/studio';
import { Plant } from '@/core/site/run/plant';
import { armAt } from '../../support/site/arms';
import { item, site } from '../../support/site/made';
import { at } from '../../support/site/stages/shops';

/** Two benches and a robot, seen so that a pixel is a metre of the floor; `asked` is what the camera is told to show. */
function studio() {
  const asked: string[] = [], keys: ((e: object) => void)[] = [], clicks: ((e: object) => void)[] = [], benches = [item('bench-1', 4, 0, 0), item('bench-2', 0, 3, Math.PI / 2)];
  const store = new Store({ mode: 'stage', picked: [] as string[], site: site(...benches), scene: [{ key: 'main' }] }), { state } = store;
  const group = new THREE.Group(), robot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 1.2)), above = (x: number, y: number) => new THREE.Vector3(x, y, 10);
  robot.position.z = 0.6;
  robot.updateMatrixWorld();
  const say = ({ min, max }: THREE.Box3) => asked.push([min.x, min.y, max.x, max.y].map((v) => v.toFixed(1)).join(' '));
  const siteCamera = { working: false, enter: (on: () => boolean) => void (siteCamera.working = on()), whole: () => asked.push('all'), all: (box?: THREE.Box3, from?: { turn: number; lift: number; room?: number }) => { if (box) say(box); else asked.push('all'); if (from) asked.push([from.turn.toFixed(2), from.lift.toFixed(2), ...(from.room ? [from.room] : [])].join(' ')); }, close: say, show: (box: THREE.Box3) => { asked.push('show'); say(box); }, lookDown: () => asked.push('down') };
  const viewport = {
    siteCamera, site: { group }, canvas: { addEventListener: (_: string, fn: (e: object) => void) => clicks.push(fn) },
    ray: (x: number, y: number) => new THREE.Raycaster(above(x, y), new THREE.Vector3(0, 0, -1)), aim: { ray: (x: number, y: number) => ({ from: above(x, y).toArray(), dir: [0, 0, -1] }) },
    robotRoot: (key: string) => (key === 'main' ? robot : null), robotHit: (x: number, y: number) => (Math.max(Math.abs(x), Math.abs(y)) < 0.2 ? { key: 'main', d: 8.8 } : null),
  };
  const plant = new Plant(state.site);
  vi.stubGlobal('addEventListener', (_: string, fn: (e: object) => void) => keys.push(fn));
  const it = { viewport, store, site: { plant } } as unknown as Studio;
  bindSiteViews(it);
  const press = (key: string, more = {}) => {
    let taken = false;
    keys.forEach((fn) => fn({ key, target: {}, preventDefault: () => (taken = true), ...more }));
    return taken;
  };
  return { it, asked, store, plant, siteCamera, press, click: (clientX: number, clientY: number) => clicks.forEach((fn) => fn({ clientX, clientY })) };
}

it('F shows what is picked or everything, and T looks straight down, while nothing is typed and in this mode only', () => {
  const { asked, store, press } = studio();
  expect([press('f'), press('T'), press('x')]).toEqual([true, true, false]);
  store.set({ picked: ['bench-1', 'main'] });
  press('F');
  expect(asked.slice(0, 2)).toEqual(['all', 'down']);
  expect(asked[2]).toMatch(/^-0\.2 .* 4\.\d /);
  expect([press('f', { metaKey: true }), press('t', { target: { closest: () => ({}) } })]).toEqual([false, false]);
  store.set({ mode: 'pose' });
  expect(press('f')).toBe(false);
  expect(asked).toHaveLength(3);
});

it('F shows somebody with all of the round they walk', () => {
  const { asked, store, press, plant } = studio(), more = site(...store.state.site.items, item('passer-1', 10, 10, 0, { walks: 'back' }, [[0, 0], [6, 0], [6, 4]]));
  plant.refit(more);
  store.set({ site: more });
  store.set({ picked: ['passer-1'] });
  press('f');
  expect(asked.at(-1)).toMatch(/^9\.\d 9\.\d 16\.0 14\.0$/);
});

it('a double click brings close what is under it, a robot too, and leaves the floor alone', () => {
  const { asked, store, click } = studio();
  click(2, 2);
  expect(asked).toEqual([]);
  click(0, 0);
  expect(asked).toEqual(['-0.2 -0.2 0.2 0.2']);
  click(4, 0);
  expect(asked[1]).toMatch(/^3\.\d /);
  store.set({ mode: 'pose' });
  click(4, 0);
  expect(asked).toHaveLength(2);
});

it('gives the camera to the stage until another mode is entered, and shows all of it when asked again', () => {
  const { it: all, asked, siteCamera } = studio();
  viewSite(all);
  expect([siteCamera.working, asked]).toEqual([true, []]);
  viewSite(all);
  expect(asked).toEqual(['all']);
});

it('shows where the robots of a stage work once it is opened, or all of it where none does', () => {
  const { it: all, asked, store } = studio(), robot = (key: string, x: number, set?: object) => ({ key, at: at(x), ...(set && { set }) }), opens = (...robots: object[]) => { store.set({ site: { ...store.state.site, robots } } as object); seeWork(all); };
  opens(robot('main', 4, { from: 'bench-1' }), robot('r2', 9));
  opens(robot('main', 4, { from: 'bench-1' }), robot('r2', 9, { to: 'bench-2' }));
  opens(robot('main', 4, { stand: 0.5 }));
  expect(asked).toEqual(['2.8 -1.2 5.2 1.2', '2.8 -1.2 10.2 1.2', 'all']);
  seeWork(all, { turn: -90, lift: 30 });
  seeWork(all, { turn: -90, lift: 30, room: 1.1 });
  expect(asked.slice(3)).toEqual(['all', '-1.57 0.52', 'all', '-1.57 0.52 1.1']);
});

it('brings what is new and picked into view, and leaves the view alone for what was there', () => {
  const { asked, store, plant } = studio(), more = site(...store.state.site.items, item('bench-3', 9, 0));
  store.set({ picked: ['bench-1'] });
  expect(asked).toEqual([]);
  plant.refit(more);
  store.set({ site: more });
  store.set({ picked: ['bench-3'] });
  expect(asked[0]).toBe('show');
  expect(asked[1]).toMatch(/^8\.\d /);
  store.set({ picked: ['bench-1'] });
  store.set({ picked: ['bench-3'] });
  expect(asked).toHaveLength(2);
});

it('shows a robot, once the stage is left, with the floor round it that it works over, wherever the stage is drawn', () => {
  const group = new THREE.Group(), asked: THREE.Box3[] = [], viewport = { site: { group }, fitBox: (box: THREE.Box3) => asked.push(box) } as unknown as Studio['viewport'];
  group.position.set(-3, 0, 0);
  viewCell({ viewport }, armAt({ x: 3, y: 1, yaw: 0 }, { up: 0.5 }));
  const [{ min, max }] = asked, middle = [min.x + max.x, min.y + max.y].map((v) => v / 2);
  expect(middle[0]).toBeCloseTo(0, 9);
  expect(middle[1]).toBeCloseTo(1, 9);
  expect([max.x - min.x > 1, max.x - min.x < 2.5, min.z, max.z > 0.8]).toEqual([true, true, 0, true]);
});
