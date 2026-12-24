/** What the floor of a built stage is painted with: its tone, lines to measure by or tiles, and a faint mirror. */
import { BACKDROP_GLSL } from '../backdrop';

/** A disc that stays under the camera, however far the camera goes. */
export const UNDER_CAMERA = /* glsl */ `
varying vec2 vAt;
varying vec3 vLook;
varying float vRim;
void main() {
  float z = modelMatrix[3].z, reach = max(300.0, 15.0 * (cameraPosition.z - z));
  vec4 at = vec4(cameraPosition.xy + position.xy * reach, z, 1.0);
  vAt = (inverse(modelMatrix) * at).xy;
  vLook = at.xyz - cameraPosition;
  vRim = length(position.xy);
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

export const TONE = /* glsl */ `${BACKDROP_GLSL}
uniform vec3 floorColor;
varying vec3 vLook;
varying float vRim;
void main() {
  // Seen at a flat angle a floor takes on the colour of the wall behind it, so there is no line where they meet.
  float steep = smoothstep(0.1, 0.9, -vLook.z / length(vLook)) * (1.0 - smoothstep(0.4, 0.95, vRim));
  gl_FragColor = vec4(untone(mix(backdropAt(), floorColor, steep)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** `field` is the middle and half the size of the place, and its floor fades out over a few metres round it. */
const FADE = /* glsl */ `
uniform vec4 field;
varying vec2 vAt;
float fade() {
  return 1.0 - smoothstep(0.15, 1.0, length(max(abs(vAt - field.xy) - field.zw, 0.0)) / 9.0);
}`;

export const PATTERN = /* glsl */ `${BACKDROP_GLSL}${FADE}
uniform vec3 lineColor;
uniform vec3 tileColor;
uniform float opacity;
uniform float tiles;
vec2 perPixel(vec2 p) {
  vec2 dx = dFdx(p), dy = dFdy(p);
  return max(sqrt(dx * dx + dy * dy), vec2(1e-6));
}
// The wider apart lines are on the screen, the stronger they are.
float lines(float every) {
  vec2 p = vAt / every, w = perPixel(p), line = 1.0 - min(abs(fract(p - 0.5) - 0.5) / w, 1.0);
  line *= clamp(log(1.0 / w / 10.0) / log(40.0), 0.0, 1.0);
  return max(line.x, line.y);
}
// Every other tile, evened out to a half where they are smaller than a pixel.
float checker(vec2 p) {
  vec2 w = perPixel(p), i = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w;
  return 0.5 - 0.5 * i.x * i.y;
}
void main() {
  vec3 color = lineColor;
  float a;
  if (tiles > 0.5) {
    float grout = lines(0.5);
    color = mix(tileColor, lineColor, grout);
    a = max(checker(vAt / 0.5) * 0.3, grout * 0.8);
  } else {
    a = max(lines(0.1), max(lines(1.0), lines(10.0)));
  }
  gl_FragColor = vec4(untone(color), a * opacity * fade());
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The stock Reflector writes alpha 1; this one only shows where something is reflected, more so at a flat angle. */
export const MIRROR = {
  name: 'PolishedGround',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 0.1 }, field: { value: null } },
  vertexShader: /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec2 vAt;
varying vec3 vLook;
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = position.xy;
  vLook = at.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
  fragmentShader: /* glsl */ `${FADE}
uniform sampler2D tDiffuse;
uniform float strength;
varying vec4 vUv;
varying vec3 vLook;
void main() {
  vec4 r = texture2DProj(tDiffuse, vUv);
  float flatness = 1.0 + vLook.z / length(vLook);
  gl_FragColor = vec4(r.rgb, r.a * strength * (0.8 + 2.0 * pow(flatness, 4.0)) * fade());
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
};
