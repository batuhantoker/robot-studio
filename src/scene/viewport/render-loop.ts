/** Draws the frames: live, as good as the machine keeps up with, or one at a time at an exact size for a recording. */
import type * as THREE from 'three';
import { type Post, createPost } from '../stage/post';
import { QualityGovernor, TIERS, type Tier } from '../stage/quality';
import type { Stage } from '../stage/renderer';
import type { Cutaway } from '../teardown/cutaway';
import { renderFrame } from './render-frame';

/** What the frames are of. */
export interface FrameSource {
  /** Bring all that moves on by `dt` seconds; returns what cuts the active robot open, if anything does. */
  advance(dt: number): Cutaway | null;
  /** Ease the view into what the panels leave of the stage, which only a live frame shares with them. */
  applyInset(dt: number): void;
  /** The camera is where the frame is seen from. */
  look(): void;
  transparentView(): boolean;
  setShadowSize(size: number): void;
}

export class RenderLoop {
  private readonly post: Post;
  private tier: Tier = TIERS[0];
  private readonly governor = new QualityGovernor((t) => {
    this.tier = t;
    this.source.setShadowSize(t.shadowSize);
  });
  private last: number;
  private clock: number;
  private readonly listeners: ((dt: number) => void)[] = [];
  private offline: { width: number; height: number; pixelRatio: number } | null = null;

  /** `hidden` is what ambient occlusion skips, and `began` when the first frame's time starts to count. */
  constructor(private readonly stage: Stage, private readonly source: FrameSource, hidden: THREE.Object3D[], began: number) {
    this.last = this.clock = began;
    this.post = createPost(stage.renderer, stage.scene, stage.camera, hidden);
    stage.renderer.setAnimationLoop(() => this.tick());
  }

  /** Runs before each frame is drawn, with the seconds since the last one. */
  onFrame(fn: (dt: number) => void): void {
    this.listeners.push(fn);
  }

  /** Stop the live loop and draw every frame at exactly width × height, with AO and full shadows. */
  beginOffline(width: number, height: number): void {
    if (this.offline) return;
    this.stage.camera.clearViewOffset();
    this.offline = { width, height, pixelRatio: this.stage.renderer.getPixelRatio() };
    this.source.setShadowSize(TIERS[0].shadowSize);
  }

  /** One offline frame: the clock advances by exactly `dt`; `prepare` runs after the frame's state is set, before drawing. */
  stepOffline(dt: number, prepare?: () => void): void {
    const o = this.offline;
    if (!o) return;
    const { renderer, camera } = this.stage;
    // Re-asserted every frame: a window resize mid-render would otherwise resize the frames.
    if (renderer.getPixelRatio() !== 1) renderer.setPixelRatio(1);
    if (renderer.domElement.width !== o.width || renderer.domElement.height !== o.height) renderer.setSize(o.width, o.height, false);
    camera.aspect = o.width / o.height;
    camera.updateProjectionMatrix();
    this.post.setSize(o.width, o.height, 1);
    this.advance(dt);
    prepare?.();
    this.source.look();
    this.post.render(this.source.transparentView());
  }

  endOffline(): void {
    const o = this.offline;
    if (!o) return;
    this.offline = null;
    this.stage.renderer.setPixelRatio(o.pixelRatio);
    this.stage.resize();
    this.source.setShadowSize(this.tier.shadowSize);
    this.clock = this.last = performance.now();
  }

  private advance(dt: number): void {
    for (const fn of this.listeners) fn(dt);
    const cutting = this.source.advance(dt);
    this.post.setClipping(cutting ? [cutting.plane] : null);
    // AO clips at one plane: a part stepped off it would return as a pale ghost.
    this.post.ao.enabled = !cutting?.stepped;
    this.stage.controls.update();
  }

  private tick(): void {
    if (this.offline) return;
    const now = performance.now();
    this.advance((now - this.clock) / 1000);
    // What robots think meanwhile takes as long in a coarser picture.
    const besides = performance.now() - now;
    this.source.applyInset((now - this.clock) / 1000);
    this.source.look();
    this.clock = now;
    renderFrame(this.stage, this.post, this.tier, this.source.transparentView());
    const end = performance.now();
    this.governor.frame(end - this.last - besides);
    this.last = end;
  }
}
