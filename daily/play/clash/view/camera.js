// The camera: follows whoever plays here with a little look-ahead, pulls out to keep everyone in, leans in for the big moments.
import { floorAt, stageOf } from '../sim/stage.js';
import { RAD, clamp, ease, lerp } from './gl.js';

const FOV = 32, HALF = Math.tan(FOV * RAD / 2), LIFT = 2.4, PITCH = -0.045, FREE = ['x', 'y', 'z', 'pitch', 'yaw', 'fov'];

export class Eye {
  constructor(cam) {
    this.cam = cam; cam.fov = FOV; this.x = 0; this.y = 5; this.w = 46; this.trauma = 0; this.t = 0; this.push = 0; this.pushX = 0; this.pushY = 0; this.ahead = 0; this.floor = 0; this.fixed = null; this.snap = true; this.shake = 1; this.lost = 0; this.dead = null;
  }
  /** Shake, 0 to 1; hits add up but never past 1. */
  hit(k) { this.trauma = Math.min(1, this.trauma + k); }
  /** Lean towards a point for a moment. */
  lean(x, y, k) { if (k > this.push) { this.push = k; this.pushX = x; this.pushY = y; } }
  /** Hold a fixed framing (menus): { x, y, w } across the fighting plane, or a free camera, { x, y, z, pitch, yaw, fov } in units and degrees. null follows the match again. */
  hold(f, snap = false) { if (!f && this.fixed && this.fixed.z != null) this.snap = true; this.fixed = f; if (snap) this.snap = true; }

  /** Glide to a free camera's place. x, y and w still say roughly what's in view, for the effects. */
  free(dt) {
    const cam = this.cam, f = this.fixed, now = this.now || (this.now = {}), q = this.snap || now.z == null ? 1 : ease(f.rate || 3, dt); this.snap = false;
    for (const k of FREE) now[k] = (now[k] ?? f[k] ?? 0) + ((f[k] ?? (k === 'fov' ? FOV : 0)) - (now[k] ?? f[k] ?? 0)) * q;
    this.trauma = Math.max(0, this.trauma - dt * 2.1); const s = this.trauma * this.trauma * this.shake * 0.4;
    cam.fov = now.fov; cam.near = 1; cam.far = 1600; cam.rotation.order = 'YXZ'; cam.position.set(now.x + Math.sin(this.t * 83) * s, now.y + Math.sin(this.t * 97 + 2) * s, now.z); cam.rotation.set(now.pitch * RAD, now.yaw * RAD, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.x = now.x - Math.tan(now.yaw * RAD) * now.z; this.y = now.y + Math.tan(now.pitch * RAD) * now.z; this.w = 2 * now.z * Math.tan(now.fov * RAD / 2) * cam.aspect; this.dist = now.z;
  }

  update(dt, world, locals, map) {
    if (this.fixed && this.fixed.z != null) { this.t += dt; return this.free(dt); } if (this.now) { this.now = null; this.cam.fov = FOV; }
    const cam = this.cam, a = cam.aspect; this.t += dt; let tx = 0, ty = 5, tw = map.view, quick = 3.4;
    if (this.fixed) { tx = this.fixed.x; ty = this.fixed.y; tw = this.fixed.w; quick = this.fixed.rate || 2.6; }
    else {
      const all = world.heroes, brawl = world.mode === 'brawl' || map.mode === 'brawl', wide = clamp(a / 1.7, 0.9, 1.14); tw = map.view * wide;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0, me = null;
      for (let i = 0; i < all.length; i++) { const h = all[i]; if (!locals.includes(h.slot)) continue; me = me || h; if (h.out > 0) continue; x0 = Math.min(x0, h.rx); x1 = Math.max(x1, h.rx); y0 = Math.min(y0, h.ry); y1 = Math.max(y1, h.ry); n++; }
      if (brawl) { // a small stage: keep the whole fight in view, leaning towards your own hero
        let ax = 0, ay = 0, m = 0, l = 1e9, r = -1e9, b = 1e9, t = -1e9;
        for (let i = 0; i < all.length; i++) { const h = all[i]; if (h.out > 0) continue; const hx = clamp(h.rx, map.bounds.l + 8, map.bounds.r - 8), hy = clamp(h.ry, -7, map.bounds.t - 9); ax += hx; ay += hy; m++; l = Math.min(l, hx); r = Math.max(r, hx); b = Math.min(b, hy); t = Math.max(t, hy); }
        if (m) { ax = (l + r) / 2; ay = (b + t) / 2; tw = clamp(Math.max(r - l + 15, (t - b + 13) * a), map.view * 0.74 * wide, map.view * 1.5); tx = n === 1 ? lerp(ax, x0, 0.25) : ax; ty = Math.max(3.4, ay + 2.6); }
        quick = 2.8;
      } else if (n === 1 && me) {
        const h = me.out > 0 ? all.find(o => locals.includes(o.slot) && o.out <= 0) : me, stage = stageOf(map.key), f = floorAt(stage, h.rx, h.ry + 0.4, world.time, 0.4);
        if (f > -900 && (h.ground || h.ry - f < 7)) this.floor += (f - this.floor) * ease(3.2, dt); else this.floor += (clamp(h.ry, 0, 30) - this.floor) * ease(1.6, dt);
        this.ahead += (h.face * 2.6 + clamp(h.vx * 0.2, -4, 4) - this.ahead) * ease(2.2, dt);
        tx = h.rx + this.ahead; ty = this.floor + 4.1 + clamp(h.ry - this.floor, -7, 40) * 0.5; quick = 4.6; this.lost = 0;
      } else if (n > 1) { tw = clamp(Math.max(x1 - x0 + 20, (y1 - y0 + 15) * a), map.view * 0.95 * wide, map.view * 2.3); tx = (x0 + x1) / 2; ty = (y0 + y1) / 2 + 3.6; quick = 3; }
      else { // out: hold the moment, then go home to wait
        this.lost += dt; if (this.lost < 1.1 || !me) { tx = this.x; ty = this.y; tw = this.w * 1.02; } else { const s = map.spawns[me.team === 1 ? 1 : 0][0]; tx = s.x; ty = 5; quick = 2.2; }
      }
      if (world.boss && Math.abs(world.boss.rx - tx) < tw * 0.7) { tw *= 1.12; ty += 1.6; }
      const h = tw / a; tx = clamp(tx, map.bounds.l + tw / 2 - 16, map.bounds.r - tw / 2 + 16); ty = clamp(ty, Math.min(3.4, map.bounds.b + h / 2 + 4), map.bounds.t - h / 2 + 5);
    }
    if (this.push > 0) { const k = Math.min(1, this.push); tx = lerp(tx, this.pushX, 0.34 * k); ty = lerp(ty, this.pushY, 0.34 * k); tw *= 1 - 0.2 * k; quick = 7; this.push = Math.max(0, this.push - dt * 1.7); }
    if (this.snap) { this.x = tx; this.y = ty; this.w = tw; this.snap = false; this.floor = 0; }
    this.x += (tx - this.x) * ease(quick, dt); this.y += (ty - this.y) * ease(quick * 0.9, dt); this.w += (tw - this.w) * ease(tw > this.w ? 3.4 : 2, dt);
    this.trauma = Math.max(0, this.trauma - dt * 2.1); const s = this.trauma * this.trauma * this.shake, dist = this.w / 2 / HALF / a;
    const jx = Math.sin(this.t * 83) * s * 0.75, jy = Math.sin(this.t * 97 + 2) * s * 0.65;
    cam.position.set(this.x + jx, this.y + LIFT + jy, dist); cam.rotation.set(PITCH, 0, Math.sin(this.t * 71) * s * 0.012); cam.near = 4; cam.far = 1600; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.dist = dist;
  }
  /** Units across the view at the fighting plane, and whether a point is inside it. */
  sees(x, y, pad = 0) { return Math.abs(x - this.x) < this.w / 2 + pad && Math.abs(y - this.y) < this.w / this.cam.aspect / 2 + pad; }
}
export { FOV };
