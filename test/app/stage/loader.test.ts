/** Robots loaded, kept by placement and freed, and refused when the stage is full. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import type { RobotSession } from '@/app/robots/session';
import type { LibraryEntry } from '@/app/state/types';
import type { RobotSpec } from '@/core/robot/schema/types';

const opened: { id: string; session: RobotSession; release: () => void }[] = [];

vi.mock('@/app/robots/load/from-spec', () => ({
  sessionFromSpec: (id: string) => new Promise<RobotSession>((resolve) => {
    const session = {
      id,
      handle: { model: { nbuffer: 150e6 }, data: { nbuffer: 1e6, narena: 14e6 } },
      dispose: vi.fn(),
    } as unknown as RobotSession;
    opened.push({ id, session, release: () => resolve(session) });
  }),
}));
vi.mock('@/app/robots/load/from-catalog', () => ({ sessionFromCatalog: vi.fn() }));
vi.mock('@/app/robots/load/from-twin', () => ({ sessionFromTwin: vi.fn() }));

const { RobotLoader, MAX_ROBOTS, heldBytes } = await import('@/app/stage/loader');
const { sessionFromCatalog } = await import('@/app/robots/load/from-catalog');

const entry = (id: string): LibraryEntry => ({
  id, title: id, group: 'mine', subtitle: '', dof: 6, chainDof: 6, category: 'arm', maker: '', tags: [], localOnly: false, spec: {} as RobotSpec,
});

/** Start a load, let its session arrive, and wait for the loader to take it. */
async function loaded(loader: InstanceType<typeof RobotLoader>, id: string, key?: string) {
  const pending = loader.load(entry(id), () => {}, key);
  await vi.waitFor(() => expect(opened.some((o) => o.id === id)).toBe(true));
  opened.find((o) => o.id === id)!.release();
  return pending;
}

describe('robot loader', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    opened.length = 0;
  });

  it('replaces the active placement and frees the old session afterwards', async () => {
    const loader = new RobotLoader(() => null);
    const a = await loaded(loader, 'a');
    const b = await loaded(loader, 'b');
    expect(loader.current).toBe(b);
    expect(a!.dispose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(a!.dispose).toHaveBeenCalledOnce();
  });

  it('keeps one session per placement', async () => {
    const loader = new RobotLoader(() => null);
    const a = await loaded(loader, 'a');
    const b = await loaded(loader, 'b', 'second');
    expect(loader.current).toBe(a);
    expect(loader.get('second')).toBe(b);
    loader.activeKey = 'second';
    expect(loader.current).toBe(b);
  });

  it('disposes a load that a newer one for the same placement overtook', async () => {
    const loader = new RobotLoader(() => null);
    const first = loader.load(entry('slow'), () => {});
    const second = loader.load(entry('fast'), () => {});
    opened.find((o) => o.id === 'fast')!.release();
    const fast = await second;
    opened.find((o) => o.id === 'slow')!.release();
    expect(await first).toBeNull();
    expect(opened.find((o) => o.id === 'slow')!.session.dispose).toHaveBeenCalledOnce();
    expect(loader.current).toBe(fast);
  });

  it('removes a placement, dropping its in-flight load', async () => {
    const loader = new RobotLoader(() => null);
    const kept = await loaded(loader, 'kept', 'gone');
    const late = loader.load(entry('late'), () => {}, 'gone');
    loader.remove('gone');
    opened.find((o) => o.id === 'late')!.release();
    expect(await late).toBeNull();
    expect(loader.get('gone')).toBeNull();
    vi.advanceTimersByTime(300);
    expect(kept!.dispose).toHaveBeenCalledOnce();
  });

  it('keeps the robot it has when the load is called off, and opens the other only once if it is asked for again', async () => {
    const loader = new RobotLoader(() => null), status = vi.fn(), one = entry('called off'), had = await loaded(loader, 'had');
    const first = loader.load(one, status);
    loader.cancel('main');
    expect(status).toHaveBeenLastCalledWith(null);
    const again = loader.load(one, status);
    loader.cancel('main');
    opened.find((o) => o.id === one.id)!.release();
    expect([await first, await again]).toEqual([null, null]);
    expect(loader.current).toBe(had);
    const { session } = opened.find((o) => o.id === one.id)!;
    expect(session.dispose).toHaveBeenCalledOnce();

    const next = entry('wanted after all'), early = loader.load(next, status);
    loader.cancel('main');
    const late = loader.load(next, status);
    expect(opened.filter((o) => o.id === next.id)).toHaveLength(1);
    opened.find((o) => o.id === next.id)!.release();
    expect(await early).toBeNull();
    expect((await late)!.id).toBe(next.id);
    expect(loader.current!.dispose).not.toHaveBeenCalled();
  });

  it('knows whether any robot is still on its way', async () => {
    const loader = new RobotLoader(() => null), says: boolean[] = [loader.isOpening], first = loader.load(entry('first'), () => {}, 'a'), second = loader.load(entry('second'), () => {}, 'b');
    says.push(loader.isOpening);
    opened.find((o) => o.id === 'first')!.release();
    await first;
    says.push(loader.isOpening);
    // Nobody waits for one that isn't wanted any more.
    loader.cancel('b');
    says.push(loader.isOpening);
    opened.find((o) => o.id === 'second')!.release();
    await second;
    expect([...says, loader.isOpening]).toEqual([false, true, true, false, false]);
  });

  it('never hands out a robot it has freed, however close to its arrival it is asked for again', async () => {
    for (let ticks = 0; ticks < 8; ticks++) {
      const loader = new RobotLoader(() => null), one = entry(`after ${ticks}`), first = loader.load(one, () => {});
      loader.cancel('main');
      opened.at(-1)!.release();
      for (let i = 0; i < ticks; i++) await Promise.resolve();
      const again = loader.load(one, () => {});
      opened.at(-1)!.release();
      expect(await first).toBeNull();
      expect((await again)!.dispose).not.toHaveBeenCalled();
    }
  });

  it('tells only the newest request that a load has failed', async () => {
    const loader = new RobotLoader(() => null), broken = { ...entry('broken'), spec: undefined }, kept = loader.load(entry('kept'), () => {});
    await expect(loader.load(broken, () => {}, 'other')).rejects.toThrow('not in the catalog');
    const early = loader.load(broken, () => {}), newest = loader.load(entry('newest'), () => {});
    expect(await early).toBeNull();
    opened.find((o) => o.id === 'newest')!.release();
    expect((await newest)!.id).toBe('newest');
    opened.find((o) => o.id === 'kept')!.release();
    expect(await kept).toBeNull();
  });

  it('says no more of a robot that has failed, though its other files still arrive', async () => {
    const status = vi.fn(), loader = new RobotLoader(() => ({ robots: [{ id: 'r', title: 'R', files: ['a', 'b'] }] }) as unknown as Catalog);
    let arrived: ((done: number, total: number) => void) | undefined;
    vi.mocked(sessionFromCatalog).mockImplementationOnce(async (_, onProgress) => {
      arrived = onProgress;
      throw new Error('a is missing');
    });
    await expect(loader.load({ ...entry('cad:r'), spec: undefined, catalogId: 'r' }, status)).rejects.toThrow('a is missing');
    arrived!(1, 2);
    expect(status).toHaveBeenLastCalledWith(null);
  });

  it('clears the status only when the last load settles', async () => {
    const loader = new RobotLoader(() => null);
    const status = vi.fn();
    const a = loader.load(entry('a'), status, 'one');
    const b = loader.load(entry('b'), status, 'two');
    opened.find((o) => o.id === 'a')!.release();
    await a;
    expect(status).not.toHaveBeenCalledWith(null);
    opened.find((o) => o.id === 'b')!.release();
    await b;
    expect(status).toHaveBeenLastCalledWith(null);
  });

  it('refuses another robot at the cap or past the memory budget', async () => {
    const loader = new RobotLoader(() => null);
    expect(loader.roomForAnother()).toBeNull();
    const many = Math.floor(1200e6 / 180e6) + 1;
    for (let i = 0; i < many; i++) await loaded(loader, `r${i}`, `k${i}`);
    expect(heldBytes(loader.get('k0')!)).toBe(180e6);
    expect(loader.roomForAnother()).toMatch(/memory/);
    for (let i = 1; i < many; i++) loader.remove(`k${i}`);
    expect(loader.roomForAnother()).toBeNull();
    for (let i = 1; i < MAX_ROBOTS; i++) await loaded(loader, `s${i}`, `s${i}`);
    expect(loader.roomForAnother()).toBe(`The stage holds up to ${MAX_ROBOTS} robots.`);
  });
});
