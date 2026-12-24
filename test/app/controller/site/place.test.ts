/** What the keys and a double click show of a stage that is being built. */
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { bindSiteViews, viewSite } from '@/app/controller/site/place';
import type { Studio } from '@/app/controller/studio/studio';
import { Plant } from '@/core/site/run/plant';
import { item, site } from '../../../support/site';

/** Two benches and a robot, seen so that a pixel is a metre of the floor; `asked` is what the camera is told to show. */
function studio() {
  const asked: string[] = [], keys: ((e: object) => void)[] = [], clicks: ((e: object) => void)[] = [], state = { mode: 'stage', picked: [] as string[] };
  const group = new THREE.Group(), robot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 1.2)), above = (x: number, y: number) => new THREE.Vector3(x, y, 10);
  robot.position.z = 0.6;
  robot.updateMatrixWorld();
  const say = ({ min, max }: THREE.Box3) => asked.push([min.x, min.y, max.x, max.y].map((v) => v.toFixed(1)).join(' '));
  const siteCamera = { working: false, enter: (on: () => boolean) => void (siteCamera.working = on()), whole: () => asked.push('all'), close: say, lookDown: () => asked.push('down') };
  const viewport = {
    siteCamera, site: { group }, canvas: { addEventListener: (_: string, fn: (e: object) => void) => clicks.push(fn) },
    ray: (x: number, y: number) => new THREE.Raycaster(above(x, y), new THREE.Vector3(0, 0, -1)), aim: { ray: (x: number, y: number) => ({ from: above(x, y).toArray(), dir: [0, 0, -1] }) },
    robotRoot: (key: string) => (key === 'main' ? robot : null), robotAt: (x: number, y: number) => (Math.max(Math.abs(x), Math.abs(y)) < 0.2 ? 'main' : null),
  };
  const plant = new Plant(site(item('bench-1', 4, 0, 0), item('bench-2', 0, 3, Math.PI / 2)));
  vi.stubGlobal('addEventListener', (_: string, fn: (e: object) => void) => keys.push(fn));
  const it = { viewport, store: { state }, site: { plant } } as unknown as Studio;
  bindSiteViews(it);
  const press = (key: string, more = {}) => {
    let taken = false;
    keys.forEach((fn) => fn({ key, target: {}, preventDefault: () => (taken = true), ...more }));
    return taken;
  };
  return { it, asked, state, siteCamera, press, click: (clientX: number, clientY: number) => clicks.forEach((fn) => fn({ clientX, clientY })) };
}

it('F shows what is picked or everything, and T looks straight down, while nothing is typed and in this mode only', () => {
  const { asked, state, press } = studio();
  expect([press('f'), press('T'), press('x')]).toEqual([true, true, false]);
  state.picked = ['bench-1', 'main'];
  press('F');
  expect(asked.slice(0, 2)).toEqual(['all', 'down']);
  expect(asked[2]).toMatch(/^-0\.2 .* 4\.\d /);
  expect([press('f', { metaKey: true }), press('t', { target: { closest: () => ({}) } })]).toEqual([false, false]);
  state.mode = 'pose';
  expect(press('f')).toBe(false);
  expect(asked).toHaveLength(3);
});

it('a double click brings close what is under it, a robot too, and leaves the floor alone', () => {
  const { asked, state, click } = studio();
  click(2, 2);
  expect(asked).toEqual([]);
  click(0, 0);
  expect(asked).toEqual(['-0.2 -0.2 0.2 0.2']);
  click(4, 0);
  expect(asked[1]).toMatch(/^3\.\d /);
  state.mode = 'pose';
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
