/** Every conveyor at a line brings what is of use there, whatever is built. */
import { describe, expect, it } from 'vitest';
import { changed } from '@/core/site/edit/change';
import { handedOut } from '@/core/site/edit/lines/brings';
import { alongWith, builds, reshaped } from '@/core/site/edit/lines/built';
import { layout } from '@/core/site/layout';
import { knows, productOf } from '@/core/site/products/all';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Site } from '@/core/site/types';

const PLANT = siteOf(READY.find((r) => r.id === 'cars')!, 'x'), size = [0.5, 0.5, 0.1] as const, mass = 20;
const PACK: OwnData = {
  name: 'Battery pack', parts: {
    tray: { size: [1.8, 1.2, 0.15], at: [0, 0, 0], mass, shapes: [{ tray: [1.8, 1.2, 0.15] }] },
    'cell-1': { size: [...size], at: [-0.5, 0.3, 0.01], mass }, 'cell-2': { size: [...size], at: [0.5, 0.3, 0.01], mass }, 'cell-3': { size: [...size], at: [-0.5, -0.3, 0.01], mass }, 'cell-4': { size: [...size], at: [0.5, -0.3, 0.01], mass },
    cover: { size: [1.8, 1.2, 0.02], at: [0, 0, 0.15], mass },
  },
};
const turned = (site: Site, product: string, id = 'station-1') => builds(layout(site), id, product);
const conveyors = ({ items }: Site) => items.filter((i) => i.kind === 'hangers');
const brings = (site: Site) => conveyors(site).map(({ name, set }) => [name, set.brings]);

it('what stands at a line at the start is as far on as robots and tunnels before it have brought it', () => {
  const first = (site: Site) => site.items.flatMap(({ id, set }) => (set.first ? [`${id} ${set.first}`] : []));
  expect(first(turned(PLANT, 'cabinet'))).toEqual(['station-1 wall-right', 'station-2 welded', 'tunnel-1 welded', 'station-3 primed', 'tunnel-2 painted', 'station-5 door', 'tunnel-3 door']);
  expect(first(turned(PLANT, 'battery'))).toEqual(['station-1 tray', 'station-2 tray', 'tunnel-1 module-4', 'station-3 module-4', 'tunnel-2 module-4', 'station-5 cover', 'tunnel-3 cover']);
  // Whatever else it was made for meanwhile.
  expect(first(turned(turned(PLANT, 'battery'), 'car'))).toEqual(first(PLANT));
});

describe('conveyors at a line that builds something else from now on', () => {
  it('bring what goes on once it has its paint after that, and until then what is on already', () => {
    expect(brings(turned(PLANT, 'cabinet'))).toEqual([['Left wall', 'wall-left'], ['Right wall', 'wall-right'], ['Door', 'door'], ['Right pieces', undefined], ['Door', 'door'], ['Right pieces', undefined]]);
  });

  it('bring all from the first on where nothing is painted, each from its own side', () => {
    const id = idOf(PACK);
    knows({ [id]: PACK });
    expect(brings(turned(PLANT, id))).toEqual([['Left pieces', undefined], ['Right pieces', 'right'], ['Left pieces', undefined], ['Right pieces', 'right'], ['Left pieces', undefined], ['Right pieces', 'right']]);
    expect(Object.fromEntries(Object.entries(productOf(id).sets).slice(0, 2).map(([k, { parts }]) => [k, parts]))).toEqual({ left: ['cell-1', 'cell-2', 'cover'], right: ['cell-3', 'cell-4', 'cover'] });
  });

  it('bring the same as before once it builds cars again, wheels to those that can bolt them on', () => {
    expect(brings(turned(turned(PLANT, 'cabinet'), 'car', 'hangers-3'))).toEqual(brings(PLANT));
  });

  it('bring no bare sheets for doors once those have their paint, and nothing that its robot has no gripper for', () => {
    const cabinets = turned(PLANT, 'cabinet'), less = { ...cabinets, robots: cabinets.robots!.filter((r) => r.set?.on !== 'station-2') };
    expect(brings(turned(less, 'car')).slice(2, 4)).toEqual(brings(PLANT).slice(2, 4));
    const tools: Record<string, string> = { 'hangers-3': 'wheel_gripper', 'hangers-5': 'panel_gripper' }, swapped = { ...cabinets, robots: cabinets.robots!.map((r) => { const tool = tools[String(r.set?.from)]; return tool ? { ...r, set: { ...r.set, tool } } : r; }) };
    expect(brings(turned(swapped, 'car')).map(([, set]) => set)).toEqual([undefined, 'right', 'wheels-left', 'rear', 'front', 'wheels-right']);
  });

  it('bring what is glued on only to where a nozzle is near, and what is written down as coming together', () => {
    const [near, far] = [PLANT, { ...PLANT, items: PLANT.items.map((i) => (i.kind === 'gluer' ? { ...i, at: { ...i.at, y: 2 * i.at.y } } : i)) }].map((site) => brings(turned(site, 'battery')).slice(0, 4));
    const front = [['Front left modules', undefined], ['Front right modules', 'front-right-modules']], right = ['Rear right modules', 'rear-right-modules'];
    expect([near, far]).toEqual([[...front, ['Left pieces', 'left'], right], [...front, ['Rear left modules', 'rear-left-modules'], right]]);
    expect(productOf('battery').sets.left.parts).toEqual(['module-1', 'module-2', 'module-5', 'module-6', 'cover']);
  });

  it('bring nothing that units come with', () => {
    const id = idOf(PACK), started = changed(turned(PLANT, id), 'linestart-1', { set: { what: 'cell-2' } });
    expect([...handedOut(layout(started), alongWith(layout(started), 'station-1'))].slice(0, 2)).toEqual([['hangers-1', 'cover'], ['hangers-2', 'right']]);
  });

  it('bring what they are set to where only its size or name changes, and nothing changes for those of no use', () => {
    const own = changed(PLANT, 'hangers-1', { set: { brings: 'bonnet' } }), larger = reshaped(layout(own), 'station-1', { like: 'car', name: 'SUV', size: [4.6, 1.95, 1.7] });
    expect(brings(larger)).toEqual(brings(own));
    const idle = { ...PLANT, robots: PLANT.robots!.filter((r) => r.set?.from !== 'hangers-1') };
    expect(turned(idle, 'cabinet').items.find((i) => i.id === 'hangers-1')).toBe(PLANT.items.find((i) => i.id === 'hangers-1'));
  });
});

it('a thing called after what it is set to goes on to be, and one with a name of its own keeps that', () => {
  const name = (id: string, set: object, from = PLANT) => changed(from, id, { set: { ...set } }).items.find((i) => i.id === id)!.name;
  expect([name('hangers-1', { brings: 'bonnet' }), name('hangers-3', { speed: 0.3 }), name('tunnel-1', { type: 'oven' }), name('tunnel-3', { time: 20 })]).toEqual(['Hoods', 'Front glass', 'Oven', 'Light check']);
  expect(name('hangers-1', { brings: 'bonnet' }, changed(PLANT, 'hangers-1', { name: 'Mine' }))).toBe('Mine');
  expect(changed(PLANT, 'hangers-1', { name: '', set: { brings: 'bonnet' } }).items.find((i) => i.id === 'hangers-1')!.name).toBeUndefined();
  // All that the car plant calls its conveyors and tunnels is such a name.
  expect(PLANT.items.filter((i) => i.kind === 'hangers' || i.kind === 'tunnel').every((i) => i.name === layout(PLANT).items.get(i.id)!.kind.names!(layout(PLANT).items.get(i.id)!.it.set))).toBe(true);
});
