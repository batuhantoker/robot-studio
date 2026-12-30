/** What robots have begun on cars and panes and not finished yet, drawn on them as far as it has come. */
import * as THREE from 'three';
import type { Good } from '../../../../core/site/goods';
import { isPane } from '../../../../core/site/products/car/joints/glue';
import { weldSpots } from '../../../../core/site/products/car/joints/spots';
import { BODY } from '../../../../core/site/products/car/skid';
import { Alike } from '../../goods/alike';
import { Gluing } from './gluing';
import { spots } from './joints';
import { BURNT } from './looks';

/** Where each spot is on a car that rides, with its z out of the sheet. */
let marks: THREE.Matrix4[] | null = null;
const placed = () => weldSpots().map(({ p: [x, y, z], n, free }) => {
  const out = new THREE.Vector3(...n), along = new THREE.Vector3(...free);
  return new THREE.Matrix4().makeBasis(along, out.clone().cross(along), out).setPosition(x, y, z + BODY);
});

export class Begun {
  readonly group = new THREE.Group();
  private marks: Alike | null = null;
  private readonly glue = new Gluing();
  private readonly at = new THREE.Matrix4();

  constructor() {
    this.group.add(this.glue.group);
  }

  /** From here on they are told anew. */
  clear(): void {
    this.glue.clear();
    this.marks?.clear();
  }

  add(at: THREE.Matrix4, { what, begun, done }: Pick<Good, 'what' | 'begun' | 'done'>): void {
    if (begun?.glue && isPane(what)) this.glue.add(at, what, begun.glue);
    // Paint hides them.
    if (!begun?.spots?.length || done.includes('primed')) return;
    this.marks ??= this.mark();
    for (const i of begun.spots) this.marks.add(this.at.multiplyMatrices(at, (marks ??= placed())[i]));
  }

  /** All of them have been told. */
  done(): void {
    this.glue.done();
    this.marks?.done();
  }

  private mark(): Alike {
    const one = new THREE.Group().add(...spots(BURNT(), [{ p: [0, 0, 0], n: [0, 0, 1], free: [1, 0, 0] }])), all = new Alike(one);
    this.group.add(all.group);
    return all;
  }
}
