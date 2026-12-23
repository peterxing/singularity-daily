// Under the bay. The ring is the light coming down through the surface; glass server halls stand on the sea floor, coral takes them over,
// and the fish come back a little more each year.
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh } from './vendor/three.min.js';
import { LIGHT, TAU, lerp, rng, shader } from './gl.js';
import { ball, box, cone, cyl, dome, rock, torus } from './geo.js';
import { K, Kit, scenery } from './kit.js';
import { SKY } from './sky.js';

const FLOOR = -8;
// The whole backdrop is one curtain of water: brighter towards the surface, with shafts of light swinging through it.
const DEEP_FRAG = `${LIGHT} ${SKY} uniform vec2 uLens; varying vec2 vP;
void main() {
  vec3 v = transpose(mat3(viewMatrix)) * vec3(vP * uLens, -1.0); vec2 q = v.xy / -v.z; float h = q.y + (cameraPosition.y - 6.0) * 0.0035; vec2 p = q - vec2(uRing.x, 0.235);
  vec3 c = mix(uLow, uMid, smoothstep(-0.22, 0.10, h)); c = mix(c, uZen, smoothstep(0.08, 0.36, h));
  float a = atan(p.x, -p.y + 0.10), n = texture2D(uNoise, vec2(a * 0.62 + uTime * 0.0042, uTime * 0.002)).b * 0.6 + texture2D(uNoise, vec2(a * 1.7 - uTime * 0.007, 0.4)).g * 0.4, d = length(p);
  c = mix(c, uGlow, smoothstep(0.50, 0.56, n) * smoothstep(0.62, 0.05, d) * 0.34 * step(-0.6, -p.y + 0.35)); c = mix(c, uGlow, smoothstep(0.62, 0.66, n) * smoothstep(0.5, 0.05, d) * 0.3);
  float R = uRing.z * 1.25, w = (texture2D(uNoise, q * 1.6 + vec2(0.0, uTime * 0.016)).g - 0.5) * R * 0.9, r = length(vec2(p.x, p.y * 1.7) + w * 0.55) / R;                    // the ring, broken up by the waves above it
  float band = step(0.94, r) * step(r, 2.15), u = floor((r - 0.94) * 5.0) / 6.0, bar = smoothstep(0.17, 0.11, abs(p.y * 1.7 / R + p.x / R * 0.22 + w / R * 0.3)) * smoothstep(3.1, 2.7, abs(p.x) / R), hoop = max(band * (1.0 - u * 0.4), bar), halo = exp(-max(r - 1.2, 0.0) * 0.9);
  vec3 hot = mix(mix(vec3(1.0, 0.97, 0.84), vec3(1.0, 0.76, 0.38), smoothstep(0.0, 0.3, u)), vec3(0.96, 0.36, 0.36), smoothstep(0.35, 0.9, u)); if (bar > 0.5) hot = vec3(1.0, 0.95, 0.8);
  c = mix(c, uGlow, halo * 0.5 * uRing.w); c = mix(c, hot, hoop * uRing.w); c = mix(c, uSea * 0.8, smoothstep(0.92, 0.80, r) * 0.9 * uRing.w * (1.0 - bar));
  float ripple = texture2D(uNoise, vec2(q.x * 1.3 / (0.42 - min(q.y, 0.36)), 0.6 / (0.42 - min(q.y, 0.36)) + uTime * 0.012)).b; c = mix(c, uGlow, smoothstep(0.62, 0.68, ripple) * smoothstep(0.17, 0.30, h) * 0.45);
  gl_FragColor = vec4(c, hoop * uRing.w * 0.6 + halo * 0.05);
}`;
const FISH_VERT = `uniform float uYear, uTime; attribute vec4 iF, iG; varying vec3 vC, vN, vW; varying vec4 vS; flat varying float vKind;
void main() { // schools: each fish keeps its place in a cloud that swims a long loop
  float born = 2027.5 + 11.0 * iF.w, on = smoothstep(born, born + 0.4, uYear), sp = mix(1.6, 3.4, iG.w), dir = iG.w > 0.5 ? 1.0 : -1.0, L = 190.0, x = mod(iG.x * L + uTime * sp + iF.x * 12.0, L) - L * 0.5;
  vec3 c = vec3(x * dir, iG.y * 34.0 - 9.0 + iF.y * 5.0 + sin(uTime * 0.7 + iF.x * 3.0) * 0.7, -26.0 - iG.z * 62.0 + iF.z * 7.0), p = position * on * mix(0.55, 1.15, iF.w); p.z += sin(uTime * 9.0 + iF.x * 20.0 - position.x * 2.6) * 0.16 * (0.5 - position.x) * on; p.x *= dir;
  vC = iG.z < 0.34 ? vec3(1.0, 0.62, 0.36) : iG.z < 0.67 ? vec3(0.62, 0.86, 0.95) : vec3(0.98, 0.84, 0.42); vKind = 0.0; vS = vec4(0.5, 1.0, 999.0, -999.0); vN = normal * vec3(dir, 1.0, 1.0); vW = c + p; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
const FISH_FRAG = `${LIGHT} varying vec3 vC, vN, vW; varying vec4 vS; flat varying float vKind; void main() { vec3 c = toon(vC, normalize(vN)); float d = length(vW - cameraPosition), f = clamp(1.0 - exp(-max(d - 40.0, 0.0) * uFogK), 0.0, 0.92); gl_FragColor = vec4(mix(c, mix(uFogB, uFogA, clamp(vW.y * 0.03 + 0.5, 0.0, 1.0)), f), 0.0); }`;

/** A glass hall: racks under a dome, on a skirt of rock. */
function hall(kit, r, x, z, R, born) {
  const y = FLOOR + 1.5, g = { born, rise: true }; kit.add(cyl(R * 1.08, R * 1.25, 3, 30), { ...g, color: '#6f97a8', kind: K.STONE, at: [x, y - 0.5, z] });
  for (let i = -2; i <= 2; i++) kit.add(box(R * 0.24, R * (1.0 - Math.abs(i) * 0.16), R * 0.5), { born, done: born + 0.8, color: '#33566e', kind: K.RACKS, seed: r(), at: [x + i * R * 0.31, y + 1 + R * (0.5 - Math.abs(i) * 0.08), z + 0.4] });
  kit.add(dome(R, 90, 30, 12), { ...g, born: born + 0.8, color: '#9fe6e0', kind: K.DOME, round: true, at: [x, y + 1, z], scale: [1, 1.05, 0.7] }).add(torus(R, 0.28, 36, 6), { ...g, born: born + 0.8, color: '#c8fff2', kind: K.STRIP, at: [x, y + 1, z], turn: [90, 0, 0], scale: [1, 0.7, 1] });
  for (let i = 0; i < 12; i++) { const a = r() * TAU; kit.add(rock(0.5 + r() * R * 0.13, 1), { born: born + 3 + r() * 6, rise: true, color: ['#ff8f7a', '#ffc46b', '#d68bd6', '#7ad6b0', '#ff7a9c'][i % 5], kind: K.CORAL, seed: r(), at: [x + Math.cos(a) * R * 1.05, y + r() * 1.8, z + Math.abs(Math.sin(a)) * R * 0.7 + 1], scale: [1, 1.2, 1] }); }
}

export function reef() {
  const kit = new Kit(), r = rng(9);
  for (let i = 0; i < 26; i++) kit.add(rock(1, 1), { color: i % 3 ? '#3f6f88' : '#4f8290', kind: K.STONE, seed: r(), at: [lerp(-150, 150, (i + r()) / 26), FLOOR - 1, -34 - r() * 90], scale: [7 + r() * 10, 2.4 + r() * 5, 6 + r() * 5] });
  kit.add(box(600, 2, 260), { color: '#4d8191', kind: K.STONE, at: [0, FLOOR - 2, -110] });
  for (const [x, z, R, born] of [[-37, -50, 10, 1990], [35, -56, 9, 2026], [-72, -74, 14, 2028.2], [10, -96, 13, 2029.6], [74, -78, 14, 2030.8], [-18, -140, 20, 2032.4], [52, -132, 19, 2034], [-112, -120, 21, 2035.4], [120, -130, 23, 2036.8]]) hall(kit, r, x, z, R, born);
  for (let i = 0; i < 46; i++) { // kelp and coral towers
    const x = lerp(-120, 120, r()), z = -28 - r() * 60, h = 7 + r() * 15, born = r() < 0.35 ? 1990 : 2028 + r() * 10; if (Math.abs(x) < 24 && z > -40) continue;
    if (i % 3) kit.add(cone(0.7 + r() * 0.5, h, 5), { born, done: born + 1.4, color: ['#3f9f7a', '#5fbf6f', '#2f8a78'][i % 3], kind: K.LEAF, seed: r(), at: [x, FLOOR + h / 2, z], turn: [r() * 8 - 4, 0, r() * 12 - 6] });
    else for (let k = 0; k < 5; k++) kit.add(ball(0.8 + r() * 1.1, 10, 7), { born: born + k * 0.5, rise: true, color: ['#ff8f7a', '#ffb35a', '#d68bd6', '#ff7a9c'][(i + k) % 4], kind: K.CORAL, seed: r(), at: [x + (r() - 0.5) * 3, FLOOR + 0.6 + k * 1.1, z + (r() - 0.5) * 2], scale: [1.2, 0.8, 1] });
  }
  const f = cone(0.34, 1.4, 6); f.rotateZ(-Math.PI / 2); f.scale(1, 1.15, 0.45); const g = new InstancedBufferGeometry(), a = [], b = [], n = 300; g.index = f.index; g.attributes = f.attributes;
  for (let i = 0, s = null; i < n; i++) { if (i % 25 === 0) s = [r(), r(), r(), r()]; a.push((r() - 0.5) * 2, (r() - 0.5) * 2, (r() - 0.5) * 2, r()); b.push(...s); } g.setAttribute('iF', new InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('iG', new InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = n;
  const fish = new Mesh(g, shader({ vertexShader: FISH_VERT, fragmentShader: FISH_FRAG })); fish.frustumCulled = false; fish.renderOrder = 5;
  return { meshes: [...scenery(kit, { deep: true, drones: 22, space: [240, -10, 24, 90] }), fish], sky: { sun: false, water: DEEP_FRAG } };
}
