/** The real Studio in Node: WebGL and the page stood in for, robots that load when a test lets them, frames made by hand. */
import { Vector3 } from 'three';
import { vi } from 'vitest';
import { initialState } from '@/app/bootstrap/initial-state';
import type { Catalog } from '@/app/library/catalog';
import type { RobotSession } from '@/app/robots/session';
import { stageBase } from '@/app/stage/frame';
import { bindScene } from '@/app/stage/scene';
import { Store } from '@/app/state/store';
import { Studio } from '@/app/studio/studio';
import type { RobotSpec } from '@/core/robot/schema/types';
import { pack, robots } from './pack';

/** Shorter than the longest step a robot may begin with, and a binary fraction, so that times add up exactly. */
export const FRAME = 1 / 64;

const page = vi.hoisted(() => {
  /** Takes any call; what is written on it has a width, and shades take colours. */
  const paper = new Proxy({}, { get: (_, key) => () => (key === 'measureText' ? { width: 20 } : key === 'createLinearGradient' ? { addColorStop() {} } : undefined), set: () => true });
  const element = () => ({
    style: {}, classList: { contains: () => false }, clientWidth: 400, clientHeight: 400,
    append() {}, setAttribute() {}, addEventListener() {}, removeEventListener() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }), getContext: () => paper,
  });
  return { element, draw: () => {}, loads: [] as string[], freed: [] as string[], held: new Map<string, Promise<void>>() };
});

vi.mock('@/scene/viewport/render-frame', () => ({ renderFrame: () => {} }));
vi.mock('@/scene/stage/post', () => ({ createPost: () => ({ ao: {}, setClipping() {} }) }));
vi.mock('@/scene/stage/renderer', async () => {
  const three = await import('three');
  return {
    createStage: () => {
      const scene = new three.Scene(), root = new three.Group(), camera = new three.PerspectiveCamera(32, 1, 0.01, 50);
      camera.up.set(0, 0, 1);
      camera.position.set(1.2, -1.4, 0.9);
      scene.add(root);
      return {
        scene, root, camera, controls: { target: new three.Vector3(), update() {} }, resize() {}, frame() {},
        renderer: { domElement: page.element(), setAnimationLoop: (fn: () => void) => (page.draw = fn) },
      };
    },
  };
});

/** A robot is built once a file, so it can't stand on the stage twice; every load is a session of its own on it. */
vi.mock('@/app/robots/load/from-spec', async (original) => {
  const { sessionFromSpec } = await original<typeof import('@/app/robots/load/from-spec')>(), built = new Map<string, Promise<RobotSession>>();
  return {
    sessionFromSpec: async (id: string, title: string, full: RobotSpec) => {
      page.loads.push(id);
      await page.held.get(id);
      // Its castings take seconds to mesh, and nobody looks at them here.
      const spec = { ...full, design: undefined }, key = JSON.stringify(spec);
      if (!built.has(key)) built.set(key, sessionFromSpec(id, title, spec));
      return { ...(await built.get(key)!), id, title, dispose: () => void page.freed.push(id) };
    },
  };
});

/** Until everything that needs no more time is done. */
const settle = () => vi.advanceTimersByTimeAsync(0).then(() => {});

/** Presets on the stage in a row, the first in control as `main`, the others `r2`, `r3` and `r4`. */
export async function openStudio(first: string, ...others: string[]) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', { createElement: page.element, createElementNS: page.element, addEventListener() {}, documentElement: page.element() });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
  vi.stubGlobal('location', { search: `?robot=${first}` });
  Object.assign(page, { loads: [], freed: [], held: new Map() });
  const store = new Store(initialState(null));
  bindScene(store);
  const said: string[] = [], says = (text: string | null) => void (text && said.push(text));
  const studio = new Studio(page.element() as unknown as HTMLElement, store, () => (pack ? { robots } as Catalog : null), says), { viewport, crew } = studio;
  await studio.activate(true, true, true);
  for (const id of others) {
    studio.addRobot(`preset:${id}`);
    await settle();
  }
  studio.take('main');
  await settle();
  return {
    studio, store, settle,
    /** Every robot asked for, and every one freed, in order. */
    loads: page.loads, freed: page.freed,
    /** What was shown over the stage, in order. */
    said,
    play(frames: number) {
      for (let i = 0; i < frames; i++) {
        vi.advanceTimersByTime(1000 * FRAME);
        page.draw();
      }
    },
    /** Where every part of these robots is on the stage, or of everyone's, in a picture taken now. */
    drawn(...keys: string[]): number[] {
      page.draw();
      return (keys.length ? keys : store.state.scene.map((r) => r.key)).flatMap((key) => {
        const root = (key === viewport.activeKey ? studio.session : crew.session(key))!.assembly.root, out: number[] = [];
        root.updateWorldMatrix(true, true);
        root.traverse((part) => {
          const at = part.getWorldPosition(new Vector3()), { x, y } = stageBase(viewport.placement, { x: at.x, y: at.y, yaw: 0 });
          out.push(x, y, at.z - studio.session!.assembly.floorZ);
        });
        return out;
      });
    },
    /** Keep a preset, or one of my own robots, from loading until it arrives, or fails. */
    hold(name: string) {
      const id = name.includes(':') ? name : `preset:${name}`;
      let done!: () => void, broken!: (e: Error) => void;
      page.held.set(id, new Promise((ok, no) => ([done, broken] = [ok, no])));
      const release = (how: () => void) => (page.held.delete(id), how(), settle());
      return { arrive: () => release(done), fail: (why: string) => release(() => broken(new Error(why))) };
    },
  };
}

/** How far the part that moved most is from where it was (m). */
export const moved = (from: number[], to: number[]) => (from.length === to.length ? Math.max(...from.map((v, i) => Math.abs(v - to[i]))) : Infinity);
