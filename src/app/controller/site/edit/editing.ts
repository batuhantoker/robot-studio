/** Building a stage by hand: what is in hand, what is pointed at, and what is asked for by a click. */
import { type Robots, FULL } from '../../../../core/site/edit/place';
import type { Reach } from '../../../../core/site/edit/snap';
import { kindOf } from '../../../../core/site/kinds';
import type { Settings, Site } from '../../../../core/site/types';
import type { Studio } from '../../studio/studio';
import { viewCentre } from '../place';
import { laidNow } from '../standing';
import { type Grasp, type Step, carrying, handled, moving } from './grasps';
import { type Handle, IDLE, type Now } from './now';
import { ghostOf } from './pale';

/** How far things catch: so much on the floor, or so much on the screen where that is more (m, px). */
const CATCH = { ends: [0.6, 28], edges: [0.15, 8] } as const, NONE: Reach = { ends: 0, edges: 0 };
/** So near to the edge of the picture the view goes along (px), by so much of what is seen in a second. */
const EDGE = 24, ALONG = 0.6;

type Answer = (id: string | null) => void;

export class Editing {
  now: Now = IDLE;
  /** Says something for a few seconds at the foot of the stage. */
  say: (text: string) => void = () => {};
  private grasp: Grasp | null = null;
  private last: Step | null = null;
  private free = false;
  private asked: { fits(id: string): boolean; then: Answer } | null = null;

  constructor(private readonly studio: Studio) {
    studio.viewport.onFrame((dt) => this.step(dt));
    studio.store.on(['picked'], () => this.answer(null));
    studio.store.on(['mode'], () => {
      this.cancel();
      this.answer(null);
      this.now = IDLE;
      this.mark();
    });
  }

  get building(): boolean {
    return this.studio.store.state.mode === 'stage';
  }

  /** What is pointed at, and where the pointer is. */
  point(x: number, y: number, pointed: string | null): void {
    const same = pointed === this.now.pointed;
    this.now = { ...this.now, x, y, pointed };
    if (!same) this.mark();
  }

  hint(hint: string | null): void {
    this.now = { ...this.now, hint };
  }

  /** Take what is picked, by a point at this height of the first of them. */
  take(ids: readonly string[], x: number, y: number, height: number): void {
    this.begin(moving(laidNow(this.studio.site.plant, ids), ids, this.robots(), this.studio.viewport.aim.ray(x, y), height), x, y);
  }

  /** A handle was pressed: from now on the pointer belongs to the stage. */
  grab(handle: Handle, { pointerId, clientX: x, clientY: y }: Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'>): void {
    const { site, store, viewport } = this.studio;
    this.begin(handled(site.plant.layout, store.state.picked, this.robots(), handle, viewport.aim.ray(x, y)), x, y);
    if (this.grasp) viewport.canvas.setPointerCapture(pointerId);
  }

  /** A card on its way from the panel. */
  carry(id: string, set?: Settings): { move(x: number, y: number): void; drop(x: number, y: number): void; cancel(): void } {
    const { site, store } = this.studio, kind = kindOf(id), grasp = kind && carrying(site.plant.layout, kind, { view: viewCentre(this.studio), picked: store.state.picked, robots: this.robots() }, set);
    const move = (x: number, y: number) => {
      if (grasp && this.grasp !== grasp) this.begin(grasp, x, y);
      this.move(x, y);
    };
    return { move, drop: (x, y) => { move(x, y); this.drop(); }, cancel: () => this.cancel() };
  }

  move(x: number, y: number, free = this.free): void {
    const { grasp } = this;
    if (!grasp) return;
    this.free = free;
    const step = grasp.to(this.studio.viewport.aim.ray(x, y), free ? NONE : this.reach());
    // What is carried in lands nowhere from where there is no floor; what stands already stays where it got to.
    if (step || grasp.what === 'carry') this.last = step;
    this.now = { ...this.now, x, y, doing: { what: grasp.what, ids: grasp.ids, kind: grasp.kind, hold: step?.hold ?? null, says: step?.says ?? null } };
    if (grasp.what === 'carry') this.show(step?.site ?? null);
    else if (step && step.site !== this.studio.store.state.site) this.studio.site.preview(step.site);
  }

  drop(): void {
    const { grasp, last } = this, { site, store } = this.studio;
    this.end();
    if (!last) return grasp && grasp.what !== 'carry' ? site.drop() : undefined;
    if (last.site !== store.state.site || grasp?.what !== 'carry') site.change(last.site);
    if (last.made) site.pick(last.made);
    if (last.note) this.say(last.note);
  }

  /** Put back what is in hand. */
  cancel(): void {
    const { grasp } = this;
    this.end();
    if (grasp && grasp.what !== 'carry') this.studio.site.drop();
  }

  /** A quarter turn for what is carried in; false when nothing is. */
  turnInHand(quarters: number): boolean {
    if (!this.grasp?.turn) return false;
    this.grasp.turn(quarters);
    this.move(this.now.x, this.now.y);
    return true;
  }

  /** The site as it would be: what is new in it stands there pale. */
  show(site: Site | null): void {
    this.studio.viewport.site.imagine(site ? ghostOf(this.studio.site.plant.layout, site) : []);
  }

  /** The next click on something that fits answers, and null comes when it is given up. Gives back how to give it up. */
  choose(fits: (id: string) => boolean, then: Answer): () => void {
    this.answer(null);
    const { items } = this.studio.site.plant.layout, asked = { fits, then };
    this.asked = asked;
    this.now = { ...this.now, fits: [...items.keys()].filter(fits).slice(0, FULL) };
    this.mark();
    return () => this.asked === asked && this.answer(null);
  }

  /** A click while something is asked for; false when nothing is. */
  answer(id: string | null): boolean {
    const { asked } = this;
    if (!asked) return false;
    if (id !== null && !asked.fits(id)) return true;
    this.asked = null;
    this.now = { ...this.now, fits: [] };
    this.mark();
    asked.then(id);
    return true;
  }

  /** The robots as they stand, by their key. */
  robots(): Robots {
    return this.studio.site.standings();
  }

  private begin(grasp: Grasp | null, x: number, y: number): void {
    this.cancel();
    if (!grasp) return;
    this.grasp = grasp;
    this.now = { ...this.now, x, y, pointed: null, hint: null, doing: { what: grasp.what, ids: grasp.ids, hold: null, says: null } };
    this.mark();
  }

  private end(): void {
    if (this.grasp?.what === 'carry') this.show(null);
    [this.grasp, this.last, this.free] = [null, null, false];
    this.now = { ...this.now, doing: null };
  }

  private reach(): Reach {
    const { siteCamera, canvas } = this.studio.viewport, px = (2 * siteCamera.size) / Math.max(canvas.clientHeight, 1), least = ([m, on]: readonly [number, number]) => Math.max(m, on * px);
    return { ends: least(CATCH.ends), edges: least(CATCH.edges) };
  }

  private mark(): void {
    const { pointed, fits } = this.now, { site, store } = this.studio, ids = new Set([...fits, ...(pointed && !store.state.picked.includes(pointed) ? [pointed] : [])]);
    this.studio.viewport.site.point([...ids].flatMap((id) => site.standing(id) ?? []));
  }

  /** Near an edge of the picture the view moves on, and what is in hand with it. */
  private step(dt: number): void {
    const { grasp, now: { x, y, pointed } } = this, { siteCamera, canvas } = this.studio.viewport;
    // Whoever is pointed at may be walking.
    if (pointed && this.studio.site.plant.layout.items.get(pointed)?.kind.group === 'people') this.mark();
    if (!grasp || grasp.what === 'turn') return;
    const r = canvas.getBoundingClientRect(), near = (v: number, lo: number, hi: number) => (v < lo + EDGE ? Math.max((v - lo) / EDGE - 1, -1) : v > hi - EDGE ? Math.min((v - hi) / EDGE + 1, 1) : 0);
    const [right, down] = [near(x, r.left, r.right), near(y, r.top, r.bottom)];
    if ((!right && !down) || (grasp.what === 'carry' && (x < r.left || x > r.right))) return;
    const far = ALONG * siteCamera.size * dt;
    siteCamera.shift(right * far, -down * far);
    this.move(x, y);
  }
}
