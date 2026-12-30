/** A robot at a line and what stands there for it alone, put elsewhere together. */
import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { ownOf, setUp } from '@/core/site/robots/spot/line/setup';
import { both, line } from '../../../../../support/site/car/line';

const [LEFT, RIGHT] = both('x', [0.5, 2.2], { stand: 0.6 }), brings = { what: 'front', at: [-2.2, 1.8] } as const;
const own = (site: ReturnType<typeof line>, key = 'main', far = 3) => ownOf(layout(site), key, far);

describe('what only one robot has', () => {
  it('is the conveyor it takes from, and the nozzle that is near to it', () => {
    expect(own(line('painted', {}, [{ ...LEFT, brings, glue: [1.1, 1.9] }, RIGHT]))).toEqual({ from: 'hangers-1', nozzle: 'gluer-1' });
    expect(own(line('painted', {}, [{ ...LEFT, brings, glue: [1.1, 1.9] }, RIGHT]), 'r2')).toEqual({});
  });

  it('isn’t a nozzle where nothing that it brings needs glue, or that is out of its reach', () => {
    expect(own(line('welded', {}, [{ ...LEFT, brings: { ...brings, what: 'left' }, glue: [1.1, 1.9] }]))).toEqual({ from: 'hangers-1' });
    expect(own(line('painted', {}, [{ ...LEFT, brings, glue: [1.1, 1.9] }]), 'main', 1)).toEqual({ from: 'hangers-1' });
  });

  it('isn’t what another one uses as well', () => {
    const site = line('painted', {}, [{ ...LEFT, brings, glue: [1.1, 1.9] }, { ...LEFT, at: [1.6, 2.2], brings }]), [main, r2] = site.robots!;
    expect([own(site), own(site, 'r2')]).toEqual([{ from: 'hangers-1' }, { from: 'hangers-2' }]);
    expect(own({ ...site, robots: [main, { ...r2, set: { ...r2.set, from: 'hangers-1' } }] })).toEqual({});
  });
});

describe('a robot put elsewhere', () => {
  const site = line('painted', {}, [{ ...LEFT, brings, glue: [1.1, 1.9] }, RIGHT]), at = (x: number, y: number) => ({ x, y, yaw: 0.5 });
  const to = setUp(site, 'main', { at: at(1, 3), stand: 0.4, things: { 'hangers-1': { at: at(-1, 5) }, 'gluer-1': { at: at(2, 5), set: { height: 1.75 } } } });

  it('stands there on such a stand, with its things where they belong then', () => {
    expect(to.robots![0]).toMatchObject({ at: at(1, 3), set: { stand: 0.4, on: 'station-1', from: 'hangers-1' } });
    const item = (id: string) => layout(to).items.get(id)!;
    expect([item('hangers-1').item.at, item('gluer-1').item.at, item('gluer-1').it.set.height]).toEqual([at(-1, 5), at(2, 5), 1.75]);
  });

  it('leaves all others alone, and the stage it was on', () => {
    expect(to.robots![1]).toEqual(site.robots![1]);
    expect(layout(to).items.get('station-1')!.item).toEqual(layout(site).items.get('station-1')!.item);
    expect(site.robots![0].at).not.toEqual(at(1, 3));
  });
});
