/** The stage builder in the real studio, without a browser. */
import { describe, expect, it } from 'vitest';
import { openStudio } from '../../../support/studio';

describe('the stage builder', () => {
  it('shows the user’s own stage with its mode, and keeps it when the mode is left', async () => {
    const { studio, store } = await openStudio('planar_3r');
    expect(studio.viewport.site.visible).toBe(false);
    store.set({ mode: 'stage' });
    expect(store.state.surroundings.environment).toBe('built');
    studio.site.add('bench', { x: 2, y: 0, yaw: 0 });
    store.set({ mode: 'motion' });
    expect(store.state.surroundings.environment).toBe('built');
  });

  it('puts items clear of each other and of the robot, picks them, and undoes', async () => {
    const { studio: { site }, store } = await openStudio('planar_3r');
    store.set({ mode: 'stage' });
    const here = { x: 0, y: 0, yaw: 0 };
    site.add('bench', here);
    site.add('bench', here);
    const [a, b] = store.state.site.items.map((i) => i.at);
    expect(Math.hypot(a.x, a.y)).toBeGreaterThan(0.8);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.7);
    expect(store.state.picked).toEqual(['bench-2']);
    site.undo();
    expect([store.state.site.items.length, store.state.picked, site.canRedo()]).toEqual([1, [], true]);
    site.redo();
    expect(store.state.site.items.length).toBe(2);
    site.edit('bench-1', { set: { height: 1 } });
    site.remove('bench-1', 'bench-2');
    expect([store.state.site.items.length, site.canRedo()]).toEqual([0, false]);
    site.undo();
    expect(store.state.site.items[0].set).toEqual({ height: 1 });
  });

  it('takes a drag back, or settles it as one step', async () => {
    const { studio: { site }, store } = await openStudio('planar_3r');
    site.add('bench', { x: 3, y: 0, yaw: 0 });
    const was = store.state.site, at = (x: number) => ({ ...was, items: was.items.map((i) => ({ ...i, at: { ...i.at, x } })) });
    for (const x of [3.1, 3.2]) site.preview(at(x));
    site.drop();
    expect(store.state.site).toBe(was);
    for (const x of [3.1, 3.2]) site.preview(at(x));
    site.change(at(3.2));
    site.undo();
    expect(store.state.site).toBe(was);
  });

  it('runs with the frames while it is shown and moving, at its own pace', async () => {
    const { studio: { site }, store, play } = await openStudio('planar_3r');
    play(64);
    expect(site.plant.time).toBe(0);
    store.set({ mode: 'stage', surroundings: { ...store.state.surroundings, environment: 'built' } });
    // Shown by the panels in the app; here nobody else tells the view.
    Object.assign(site, { view: { visible: true, show() {}, pose() {}, pick() {} } });
    play(64);
    expect(site.plant.time).toBeCloseTo(1, 9);
    store.set({ sitePace: 4 });
    play(64);
    expect(site.plant.time).toBeCloseTo(5, 9);
    store.set({ surroundings: { ...store.state.surroundings, motion: false } });
    play(64);
    expect(site.plant.time).toBeCloseTo(5, 9);
  });

  it('makes the same seconds as the robots while it is built, and real time in every other mode', async () => {
    const { studio: { site, crew }, studio, store, play, hold } = await openStudio('planar_3r', 'stanford_arm');
    Object.assign(site, { view: { visible: true, show() {}, pose() {}, pick() {} } });
    store.set({ sitePace: 10, mode: 'trajectory', playing: false, surroundings: { ...store.state.surroundings, environment: 'built' } });
    play(32);
    expect([site.plant.time, crew.clock]).toEqual([0.5, 0]);
    store.set({ mode: 'stage' });
    const again = () => (site.plant.restart(), studio.restartStage());
    again();
    play(16);
    expect([site.plant.time, crew.clock, store.state.time]).toEqual([2.5, 2.5, 2.5]);
    const late = hold('cylindrical_robot');
    studio.addRobot('preset:cylindrical_robot');
    play(8);
    await late.arrive();
    play(8);
    expect([site.plant.time, crew.clock]).toEqual([3.75, 3.75]);
    store.set({ surroundings: { ...store.state.surroundings, motion: false } });
    play(8);
    expect([site.plant.time, crew.clock]).toEqual([3.75, 3.75]);
  });
});
