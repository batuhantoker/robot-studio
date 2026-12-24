/** How a take looks: the tool path as a tube, a turntable view of it all, and the timecode in the corner. */
import * as THREE from 'three';
import { PALETTE } from '../../../scene/stage/palette';
import type { Backdrop } from '../../../scene/stage/surroundings';

export function pathTube(points: number[][], radius: number): THREE.Mesh | null {
  const pts = points.map((p) => new THREE.Vector3(p[0], p[1], p[2])).filter((p, i, all) => i === 0 || p.distanceTo(all[i - 1]) > radius * 0.05);
  if (pts.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, Math.min(pts.length * 3, 1200), radius, 10, false),
    new THREE.MeshBasicMaterial({ color: PALETTE.accent, transparent: true, opacity: 0.9, toneMapped: false }),
  );
  tube.renderOrder = 5;
  return tube;
}

/** A turntable start for 16:9: robot and path fill the frame, seen from the current side at a calm elevation. */
export function turntable(subject: THREE.Box3, view: { position: THREE.Vector3; target: THREE.Vector3 }, fov: number) {
  const sphere = subject.getBoundingSphere(new THREE.Sphere());
  const flat = view.position.clone().sub(view.target).setZ(0);
  if (flat.lengthSq() < 1e-8) flat.set(0.62, -0.68, 0);
  const elevation = THREE.MathUtils.degToRad(22);
  const dir = flat.normalize().multiplyScalar(Math.cos(elevation)).setZ(Math.sin(elevation));
  const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(fov / 2))) * 0.92;
  return { target: sphere.center, position: sphere.center.clone().addScaledVector(dir, distance), distance };
}

export function paintTimecode(g: CanvasRenderingContext2D, b: Backdrop, title: string, time: number, duration: number): void {
  const h = g.canvas.height;
  const size = Math.round(h * 0.022);
  const pad = Math.round(h * 0.04);
  g.textBaseline = 'alphabetic';
  g.font = `600 ${size}px "Inter Variable", Inter, system-ui, sans-serif`;
  g.fillStyle = b.dark ? 'rgba(255,255,255,0.92)' : 'rgba(22,24,27,0.9)';
  g.fillText(title, pad, h - pad - size * 1.5);
  g.font = `500 ${Math.round(size * 0.85)}px "JetBrains Mono", ui-monospace, monospace`;
  g.fillStyle = b.dark ? 'rgba(255,255,255,0.6)' : 'rgba(22,24,27,0.5)';
  g.fillText(`t ${time.toFixed(2)} s  /  ${duration.toFixed(2)} s`, pad, h - pad);
}
