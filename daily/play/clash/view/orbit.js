// Above the night side of the Earth. The planet fills the bottom of the picture, and its lights spread, join up and climb into orbit
// as the years go by: satellites, then server platforms with their radiators, then a ring of them right round the world.
import { FrontSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, SphereGeometry } from './vendor/three.min.js';
import { LIGHT, rng, shader } from './gl.js';
import { ball, box, cyl, dome, rbox, torus } from './geo.js';
import { K, Kit, scenery } from './kit.js';
import { SKY } from './sky.js';

const R = 620, CY = -R + 9, CZ = -560;
const EARTH_VERT = 'varying vec3 vN, vW, vP; void main() { vP = normalize(position.xzy) * vec3(1.0, 1.0, -1.0); vN = normal; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }';
const EARTH_FRAG = `${LIGHT} ${SKY} varying vec3 vN, vW, vP;
void main() {
  vec3 e = normalize(cameraPosition - vW); float f = 1.0 - clamp(dot(normalize(vN), e), 0.0, 1.0), turn = uTime * 0.0016;
  vec2 u = vec2(atan(vP.x, vP.z) / 6.2832 + turn, asin(vP.y) / 3.1416);
  float land = texture2D(uNoise, u * vec2(5.0, 4.0)).r * 0.65 + texture2D(uNoise, u * vec2(17.0, 14.0)).g * 0.35, coast = smoothstep(0.50, 0.515, land);
  vec3 c = mix(vec3(0.035, 0.07, 0.17), mix(vec3(0.075, 0.12, 0.17), vec3(0.07, 0.19, 0.16), smoothstep(2031.0, 2037.0, uYear)), coast); c *= 1.0 + 0.4 * step(0.56, land) * coast;
  float grown = smoothstep(2026.5, 2040.0, uYear), dots = texture2D(uNoise, u * vec2(150.0, 110.0)).a, towns = texture2D(uNoise, u * vec2(34.0, 27.0)).b;   // towns, then cities, then a web of them
  float lit = coast * smoothstep(0.66 - 0.2 * grown, 0.7 - 0.2 * grown, dots * 0.62 + towns * 0.38), web = coast * smoothstep(0.035, 0.012, abs(towns - 0.52)) * smoothstep(0.3, 0.9, grown) + (1.0 - coast) * smoothstep(0.016, 0.006, abs(towns - 0.5)) * smoothstep(0.55, 1.0, grown) * 0.7;
  vec3 lamp = mix(vec3(1.0, 0.72, 0.38), vec3(0.62, 0.9, 1.0), step(0.55, texture2D(uNoise, u * vec2(3.0, 2.0) + 0.3).g) * grown);
  c = mix(c, lamp, clamp(lit * 0.95 + web * 0.75, 0.0, 1.0));
  float cloud = smoothstep(0.60, 0.63, texture2D(uNoise, u * vec2(6.0, 11.0) + vec2(uTime * 0.0006, 0.2)).g); c = mix(c, vec3(0.20, 0.25, 0.42), cloud * 0.42);
  float aur = smoothstep(0.55, 0.75, texture2D(uNoise, vec2(u.x * 9.0 + uTime * 0.004, 0.3)).r) * smoothstep(0.52, 0.62, f) * smoothstep(0.9, 0.8, f); c += vec3(0.12, 0.75, 0.5) * aur * 0.5;
  c = mix(c, uGlow, smoothstep(0.72, 1.0, f) * 0.9); gl_FragColor = vec4(c, (lit + web) * 0.4 * (1.0 - f) + smoothstep(0.9, 1.0, f) * 0.4);
}`;
const AIR_FRAG = `${LIGHT} ${SKY} varying vec3 vN, vW, vP; void main() { float f = clamp(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0, 1.0); float a = pow(f, 2.2) * 2.6; a = clamp(a, 0.0, 1.0) * 0.55; gl_FragColor = vec4(uGlow * a, a * 0.25); }`;

const SAT_VERT = `uniform float uYear, uTime; attribute vec4 iS; varying vec3 vC, vN, vW; varying vec4 vS; flat varying float vKind;
void main() { // a belt of platforms: a few at first, a closed ring by 2040
  float born = 2027.0 + 13.0 * iS.x, on = smoothstep(born, born + 0.4, uYear), a = iS.y * 6.2832 + uTime * 0.012, r = ${(R + 74).toFixed(1)} + (iS.z - 0.5) * 16.0, tilt = 0.30; vec3 c = vec3(sin(a) * r, 0.0, cos(a) * r); c = vec3(c.x, c.x * 0.1 - c.z * sin(tilt) + 232.0, c.z * cos(tilt));
  vec3 w = vec3(0.0, ${CY.toFixed(1)}, ${CZ.toFixed(1)}) + c + position * on * (1.6 + iS.w * 2.2); vC = abs(normal.y) > 0.7 ? vec3(0.2, 0.3, 0.6) : vec3(0.85, 0.87, 0.95); vKind = position.x > 0.9 ? 8.0 : 0.0; if (vKind > 4.0) vC = vec3(1.0, 0.82, 0.5);
  vS = vec4(iS.x, 1.0, 999.0, -999.0); vN = normal; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
const SAT_FRAG = `${LIGHT} varying vec3 vC, vN, vW; varying vec4 vS; flat varying float vKind; void main() { float l = 0.45 + 0.55 * step(0.0, dot(normalize(vN), uKey)); gl_FragColor = vec4(vKind > 4.0 ? vC : vC * l * 0.8, vKind > 4.0 ? 0.8 : 0.0); }`;

/** A platform of servers, with radiators like sails. */
function platform(kit, r, x, y, z, s, born) {
  const on = { born, rise: true, seed: r() }; kit.add(rbox(9 * s, 2.6 * s, 3 * s, 0.3, 1), { ...on, color: '#8f98bd', kind: K.RACKS, at: [x, y, z] }).add(box(10 * s, 0.5 * s, 3.4 * s), { ...on, color: '#dfe3f0', at: [x, y + 1.5 * s, z] }).add(cyl(0.3 * s, 0.3 * s, 14 * s, 8), { ...on, color: '#a9b0cc', at: [x, y, z], turn: [0, 0, 90] });
  for (const k of [-1, 1]) for (let i = 0; i < 2; i++) kit.add(box(3.6 * s, 7 * s, 0.16 * s), { ...on, born: born + 0.3 + i * 0.3, color: i ? '#3b56a0' : '#e6e9f4', kind: i ? K.CURTAIN : K.PLAIN, at: [x + k * (6.6 + i * 4.2) * s, y + 0.2, z], turn: [0, k * 14, 0] });
  kit.add(box(0.7 * s, 0.7 * s, 0.7 * s), { ...on, color: '#ff4a3a', kind: K.BEACON, at: [x, y + 2.4 * s, z] });
}

export function orbit() {
  const kit = new Kit(), r = rng(23), u = {}, globe = new SphereGeometry(R, 96, 64), earth = new Mesh(globe, shader({ uniforms: u, vertexShader: EARTH_VERT, fragmentShader: EARTH_FRAG })), air = new Mesh(new SphereGeometry(R * 1.022, 72, 48), shader({ uniforms: u, vertexShader: EARTH_VERT, fragmentShader: AIR_FRAG, side: 1, transparent: true, depthWrite: false, blending: 5, blendSrc: 201, blendDst: 201, blendSrcAlpha: 201, blendDstAlpha: 201 }));
  for (const m of [earth, air]) { m.position.set(0, CY, CZ); m.frustumCulled = false; } earth.renderOrder = 6; air.renderOrder = 12;
  // near neighbours: this deck was the first of many
  for (const [x, y, z, s, born] of [[-52, 17, -90, 0.9, 2027.6], [50, 20, -110, 1, 2028.8], [-30, 31, -170, 1, 2030.4], [86, 15, -150, 1.2, 2031.6], [-104, 26, -160, 1.4, 2033], [38, 36, -200, 1.2, 2034.4], [-76, 40, -210, 1.5, 2035.4], [118, 34, -210, 1.8, 2036.8]]) platform(kit, r, x, y, z, s, born);
  kit.add(cyl(3.6, 3.6, 22, 24), { born: 1990, color: '#cfd5e8', kind: K.CURTAIN, round: true, seed: 0.3, at: [-38, -7, -46], turn: [0, 0, 90] }).add(ball(5, 22, 16), { color: '#dfe3f0', kind: K.STONE, at: [-25, -7, -46] }).add(torus(9, 0.8, 44, 8), { born: 2029, rise: true, color: '#e8ebf6', at: [-25, -7, -46], turn: [70, 20, 0] }).add(torus(9, 0.24, 44, 6), { born: 2029, rise: true, color: '#9fe6ff', kind: K.STRIP, at: [-25, -7, -45.2], turn: [70, 20, 0] });
  kit.add(dome(6, 90, 26, 9), { born: 2034, rise: true, color: '#bfe6c8', kind: K.DOME, round: true, at: [40, -9, -52] }).add(cyl(6.4, 5.2, 2.4, 26), { born: 2033.6, rise: true, color: '#e3e6ee', at: [40, -10.2, -52] });
  const g = new InstancedBufferGeometry(), b = box(2, 0.12, 1.2), n = 420, data = []; g.index = b.index; g.attributes = b.attributes; for (let i = 0; i < n; i++) data.push(Math.pow(r(), 0.55), r(), r(), r()); g.setAttribute('iS', new InstancedBufferAttribute(new Float32Array(data), 4)); g.instanceCount = n;
  const belt = new Mesh(g, shader({ uniforms: u, vertexShader: SAT_VERT, fragmentShader: SAT_FRAG, side: FrontSide })); belt.frustumCulled = false; belt.renderOrder = 5;
  return { meshes: [...scenery(kit, { drones: 40, space: [300, 8, 46, 170] }), earth, air, belt], sky: { sun: true, lift: 0.075 } };
}
