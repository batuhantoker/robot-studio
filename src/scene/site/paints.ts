/** The paints, metals and plastics of a site: one material each, however many items use it. */
import * as THREE from 'three';
import { canvasTexture } from '../stage/scenery/kit';

const kept = new Map<string, THREE.Material>();
const shared = new Set<THREE.Material>();

/** The same material for the same key, made when it is first asked for. */
export function once<T extends THREE.Material>(key: string, make: () => T): T {
  if (!kept.has(key)) {
    const m = make();
    kept.set(key, m);
    shared.add(m);
  }
  return kept.get(key) as T;
}

/** Whether other items use it too, so that it must not be thrown away with one. */
export const isShared = (m: THREE.Material): boolean => shared.has(m);

const plain = new WeakSet<THREE.Material>();
/** A corner can keep all there is to this one. */
export const plainly = <T extends THREE.MeshStandardMaterial>(m: T): T => (plain.add(m), m);
export const isPlain = (m: THREE.Material): boolean => plain.has(m);

/** So much darker, or lighter from 1 on. */
export const shaded = (color: string, by: number): string => `#${new THREE.Color(color).multiplyScalar(by).getHexString()}`;

export const paint = (color: string, roughness = 0.55, metalness = 0): THREE.MeshStandardMaterial =>
  once(`${color} ${roughness} ${metalness}`, () => plainly(new THREE.MeshStandardMaterial({ color, roughness, metalness })));

/** What the whole place is painted in, so that a machine and a shelf by different hands belong together. */
export const PAINT = {
  /** Frames and legs. */
  frame: () => paint('#4c5661', 0.5, 0.25),
  /** Housings and doors. */
  panel: () => paint('#e4e7ea', 0.5, 0.05),
  /** The second colour of housings. */
  trim: () => paint('#3a4148', 0.55, 0.1),
  alu: () => paint('#bfc4ca', 0.38, 0.75),
  steel: () => paint('#8d949c', 0.35, 0.85),
  rubber: () => paint('#23262a', 0.92),
  plastic: () => paint('#2b2f34', 0.6),
  /** Guards, posts and edges to watch. */
  yellow: () => paint('#f2b51d', 0.5, 0.1),
  red: () => paint('#d6182b', 0.45),
  blue: () => paint('#2c64b4', 0.5),
  green: () => paint('#2e9d6a', 0.5),
  wood: () => paint('#c8a273', 0.8),
  top: () => paint('#d8c3a0', 0.62),
  card: () => paint('#c39a6b', 0.88),
  tape: () => paint('#a77f4b', 0.55),
} as const;

export const glass = (): THREE.MeshStandardMaterial =>
  once('glass', () => new THREE.MeshStandardMaterial({ color: '#d7e7ef', roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));

/** A picture drawn once and used by every material that asks for it by this key. */
const pictures = new Map<string, THREE.CanvasTexture>();
export function picture(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true): THREE.CanvasTexture {
  if (!pictures.has(key)) pictures.set(key, canvasTexture(w, h, draw, color));
  return pictures.get(key)!;
}
