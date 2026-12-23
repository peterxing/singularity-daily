// Solid shapes for characters and props. Everything is built from these in code; there are no model files.
import {
  BufferGeometry, Float32BufferAttribute, SphereGeometry, CylinderGeometry, TorusGeometry, CapsuleGeometry, LatheGeometry, ExtrudeGeometry,
  RoundedBoxGeometry, BoxGeometry, IcosahedronGeometry, OctahedronGeometry, Shape, Vector2, Vector3, CatmullRomCurve3,
} from './vendor/three.min.js';

/** A box with rounded edges: width, height, depth, corner radius. */
export const rbox = (w, h, d, r = 0.08, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const box = (w, h, d) => new BoxGeometry(w, h, d);
export const ball = (r, w = 18, h = 13) => new SphereGeometry(r, w, h);
/** Part of a sphere: from the top down to `to` degrees (90 = a half dome). */
export const dome = (r, to = 90, w = 20, h = 8) => new SphereGeometry(r, w, h, 0, Math.PI * 2, 0, to * Math.PI / 180);
export const cyl = (top, bottom, h, seg = 16) => new CylinderGeometry(top, bottom, h, seg);
export const cone = (r, h, seg = 12) => new CylinderGeometry(0.001, r, h, seg);
export const torus = (r, tube, seg = 24, sides = 8, arc = Math.PI * 2) => new TorusGeometry(r, tube, sides, seg, arc);
export const capsule = (r, len, seg = 12) => new CapsuleGeometry(r, Math.max(0.001, len), 4, seg);
export const gem = r => faceted(new OctahedronGeometry(r, 0));
export const rock = (r, detail = 0) => faceted(new IcosahedronGeometry(r, detail));
/** Spin a [[radius, y], ...] profile (bottom to top) around the y axis. */
export const lathe = (profile, seg = 20) => new LatheGeometry(profile.map(p => new Vector2(p[0], p[1])), seg);

/** Hard-edged version of a geometry. */
export function faceted(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  return g;
}

/** A flat outline [[x, y], ...] cut from a sheet `depth` thick, centred on z, with an optional bevel. */
export function slab(points, depth, bevel = 0, holes = []) {
  const s = new Shape(points.map(p => new Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new Shape(h.map(p => new Vector2(p[0], p[1]))));
  const g = new ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2 + bevel);
  return g;
}

/** Points on a circle, for slabs: radius, count, start angle. Radius may be a function of the index. */
export const ringPoints = (r, n, a0 = 0) => Array.from({ length: n }, (_, i) => {
  const a = a0 + i / n * Math.PI * 2, k = typeof r === 'function' ? r(i) : r;
  return [Math.cos(a) * k, Math.sin(a) * k];
});

const P = new Vector3(), T = new Vector3(), S = new Vector3(), N = new Vector3();
/** A tapering tube through points. radius(u) gives a number, or [across, through] for a flattened one. */
export function tube(points, radius, { seg = 12, sides = 8, side = [1, 0, 0] } = {}) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, r = radius(u), rx = Array.isArray(r) ? r[0] : r, rz = Array.isArray(r) ? r[1] : r;
    curve.getPoint(u, P); curve.getTangent(u, T);
    S.set(side[0], side[1], side[2]).addScaledVector(T, -T.dot(S)).normalize();
    N.crossVectors(T, S);
    for (let j = 0; j < sides; j++) {
      const a = j / sides * Math.PI * 2, c = Math.cos(a) * rx, s = Math.sin(a) * rz;
      pos.push(P.x + S.x * c + N.x * s, P.y + S.y * c + N.y * s, P.z + S.z * c + N.z * s);
    }
    if (i < seg) for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      idx.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  for (const [ring, flip] of [[0, true], [seg, false]]) {
    const c = pos.length / 3; curve.getPoint(ring / seg, P); pos.push(P.x, P.y, P.z);
    for (let j = 0; j < sides; j++) { const a = ring * sides + j, b = ring * sides + (j + 1) % sides; idx.push(c, flip ? b : a, flip ? a : b); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A curved plate with its own 0-1 texture square, lying on an ellipsoid and facing +z. Angles in degrees. */
export function facePlate(rx, ry, rz, wide, high, tilt = 0, nx = 14, ny = 12) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, a = (u - 0.5) * wide * Math.PI / 180, b = ((v - 0.5) * high + tilt) * Math.PI / 180;
    const x = Math.sin(a) * Math.cos(b), y = Math.sin(b), z = Math.cos(a) * Math.cos(b);
    pos.push(x * rx, y * ry, z * rz);
    N.set(x / rx, y / ry, z / rz).normalize(); nor.push(N.x, N.y, N.z);
    uv.push(u, v);
    if (i < nx && j < ny) { const k = j * (nx + 1) + i; idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** A ribbon hanging down -y, `len` long, in `n` steps, for scarves and hair. width(u) may vary. */
export function ribbon(len, width, thick, n) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, w = width(u) / 2, t = thick / 2;
    pos.push(-w, -u * len, t, w, -u * len, t, w, -u * len, -t, -w, -u * len, -t);
    if (i < n) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); }
  }
  idx.push(0, 1, 2, 0, 2, 3); const e = n * 4; idx.push(e, e + 2, e + 1, e, e + 3, e + 2);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return faceted(g);
}
