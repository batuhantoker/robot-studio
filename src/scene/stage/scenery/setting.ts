/** What a setting around the robot is, how it turns to face a standing robot, and how it is freed. */
import * as THREE from 'three';

/**
 * How the robot meets its setting. A standing robot (a humanoid) works at a bench in front of it rather
 * than being bolted on top: `hand` is the work-surface height above the floor (m), `front` how far ahead
 * of the base the bench edge sits (m), and `facing` the heading the robot faces (rad, +x is 0).
 */
export interface Stance {
  standing: boolean;
  hand: number;
  front?: number;
  facing?: number;
}

/** A setting as built for one robot size; every length is a multiple of the robot's radius `s`. */
export interface Scenery {
  group: THREE.Group;
  /** Wire mesh and glass: ambient occlusion would shade what is seen through them as if they were solid. */
  seeThrough?: THREE.Object3D[];
  /** Poses the moving parts at scenery time `t` (s). A pure function of `t`, so rebuilds and video frames agree. */
  pose?(t: number): void;
}

/**
 * A bench built around a bolted robot (top at z = 0, front edge along y = `edge`), turned to face a
 * standing robot instead: the front edge `stance.front` ahead of it and the top at `stance.hand`.
 */
export function standBefore(sc: Scenery, edge: number, stance: Stance | undefined): Scenery {
  if (!stance?.standing) return sc;
  const place = <T extends THREE.Object3D>(o: T): T => {
    o.rotation.z = -Math.PI / 2;
    o.position.set((stance.front ?? 0) - edge, 0, stance.hand);
    return o;
  };
  const group = new THREE.Group();
  group.add(place(sc.group));
  const seeThrough = sc.seeThrough?.length ? [place(new THREE.Group().add(...sc.seeThrough))] : undefined;
  return { ...sc, group, seeThrough };
}

/** Frees what a built setting holds on the GPU. */
export function dispose(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const mats = mesh.material ? ([] as THREE.Material[]).concat(mesh.material) : [];
    for (const m of mats) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
}
