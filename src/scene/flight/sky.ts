/**
 * The sky over the airfield: a gradient from zenith to a hazy horizon, the sun's glow, and a drifting layer
 * of fair-weather cloud. It hazes into the scene's fog colour at and below the horizon, the same way the
 * ground fades into it, so the two meet without a seam whichever way the frame is drawn.
 */
import * as THREE from 'three';
import { NOISE_GLSL } from './noise';

export function createSky(sun: THREE.Vector3): THREE.Mesh {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    zenith: { value: new THREE.Color('#3f78c2') },
    horizon: { value: new THREE.Color('#b9cfe3') },
    sunColour: { value: new THREE.Color('#fff0d8') },
    sunDir: { value: sun.clone() },
    time: { value: 0 },
  }]);
  const material = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  // On the far plane, so it never clips and never hides anything.
  gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
}`,
    fragmentShader: /* glsl */ `
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 sunColour;
uniform vec3 sunDir;
uniform vec3 fogColor;
uniform float time;
varying vec3 vDir;
${NOISE_GLSL}
float clouds(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * flightNoise(p);
    p = p * 2.07 + vec2(1.7, -0.9);
    a *= 0.5;
  }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.z, 0.0);
  vec3 colour = mix(horizon, zenith, smoothstep(0.0, 1.0, pow(up, 0.55)));
  float toward = max(dot(d, sunDir), 0.0);
  colour += sunColour * (pow(toward, 900.0) * 30.0 + pow(toward, 24.0) * 0.35 + pow(toward, 4.0) * 0.08);
  // Cloud layer: the noise seen on a high flat sheet, thinning toward the horizon.
  vec2 sheet = d.xy / max(d.z, 0.035) * 1.6 + vec2(time * 0.004, time * 0.0015);
  float c = clouds(sheet);
  float cover = smoothstep(0.5, 0.78, c) * smoothstep(0.015, 0.2, d.z);
  vec3 cloud = mix(vec3(0.78, 0.81, 0.86), vec3(1.04, 1.03, 1.01), smoothstep(0.52, 0.85, c)) + sunColour * pow(toward, 6.0) * 0.25;
  colour = mix(colour, cloud, cover * 0.9);
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - smoothstep(-0.015, 0.11, d.z));
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.name = 'flight-sky';
  mesh.onBeforeRender = (_r, _s, camera) => {
    uniforms.time.value = performance.now() / 1000;
    mesh.position.copy(camera.position);
    mesh.updateMatrixWorld();
  };
  return mesh;
}
