/** The light in a room with all its lamps on, given to materials that a single lamp far outside would leave half dark. */
import * as THREE from 'three';

/** What a material adds: declarations for both shaders, lines for the vertex one, and what it does to its colour and to the light it sends out. */
interface Extra {
  key: string;
  head: string;
  vertex?: string;
  functions?: string;
  color?: string;
  light?: string;
}

/** Corners of the room get a soft shade: a face knows its room, as half its length, half its width, and its height, which is below 0 for a film set. */
const CORNERS: Extra = {
  key: 'corners',
  head: 'varying vec3 vRoom, vSpot, vFace;',
  vertex: 'vRoom = room; vSpot = position; vFace = abs(normal);',
  color: `vec2 aside = vRoom.z < 0.0 ? vRoom.xy + vec2(vSpot.x, -vSpot.y) : vRoom.xy - abs(vSpot.xy);
    vec3 away = max(vec3(aside, min(vSpot.z, abs(abs(vRoom.z) - vSpot.z) + 0.4)), 0.0);
    vec3 corner = mix(1.0 - 0.34 * exp(-1.6 * away), vec3(1.0), vFace);
    diffuseColor.rgb *= corner.x * corner.y * corner.z;`,
};

/** `soft` is the share of the lamp outside that is kept, `own` the light a face has from all sides. */
export function roomLight<M extends THREE.MeshStandardMaterial>(m: M, soft: number, own: number, corners = true, extra?: Extra): M {
  const all = [...(corners ? [CORNERS] : []), ...(extra ? [extra] : [])], of = (part: keyof Extra) => all.map((e) => e[part] ?? '').join('\n');
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${corners ? 'attribute vec3 room;' : ''}\n${of('head')}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${of('vertex')}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${of('head').replace(/attribute[^;]*;/g, '')}\n${of('functions')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${of('color')}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= ${soft.toFixed(3)};
        reflectedLight.indirectDiffuse += ${own.toFixed(3)} * diffuseColor.rgb;
        ${of('light')}`);
  };
  m.customProgramCacheKey = () => `room ${soft} ${own} ${all.map((e) => e.key)}`;
  return m;
}

/** A picture that is lit from within. */
export const lit = (map: THREE.Texture): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: '#444444', map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.75, roughness: 0.5 });
