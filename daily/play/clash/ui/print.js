// Printing: turns one of the photographer's negatives into one ink on paper. Newspapers cut people out of a picture, pushed the background
// back with an airbrush, and printed the tones as dots with the fine lines solid; this does the same.

const canvas = (w, t) => Object.assign(document.createElement('canvas'), { width: Math.max(2, Math.round(w)), height: Math.max(2, Math.round(t)) });
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const soft = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** A negative's two pictures: the scene, and the people in front of it cut out. Kept on the negative. */
function develop(neg) {
  if (neg.prints) return neg.prints;
  const { w, h, back, dark, light } = neg, row = w * 4, scene = canvas(w, h), cut = canvas(w, h), a = scene.getContext('2d'), b = cut.getContext('2d'), rear = a.createImageData(w, h), front = b.createImageData(w, h), d = front.data;
  for (let y = 0; y < h; y++) {
    const from = (h - 1 - y) * row, to = y * row;      // the graphics card hands rows over from the bottom up
    rear.data.set(back.subarray(from, from + row), to);
    for (let x = 0; x < row; x += 4) {
      const i = from + x, o = to + x, seen = 255 - Math.max(light[i] - dark[i], light[i + 1] - dark[i + 1], light[i + 2] - dark[i + 2]);
      if (seen < 4) continue;
      const k = 255 / seen;
      d[o] = dark[i] * k;
      d[o + 1] = dark[i + 1] * k;
      d[o + 2] = dark[i + 2] * k;
      d[o + 3] = seen;
    }
  }
  for (let i = 3; i < rear.data.length; i += 4) rear.data[i] = 255;
  a.putImageData(rear, 0, 0);
  b.putImageData(front, 0, 0);
  return (neg.prints = { scene, cut });
}

/** Draw a picture to cover w by t; by > 1 goes through a small copy on the way, which blurs it. */
function lay(src, w, t, by = 1) {
  const out = canvas(w, t), x = out.getContext('2d', { willReadFrequently: true }), k = Math.max(w / src.width, t / src.height), sw = src.width * k, sh = src.height * k;
  x.imageSmoothingQuality = 'high';
  if (by > 1) {
    const s = canvas(w / by, t / by), z = s.getContext('2d');
    z.imageSmoothingQuality = 'high';
    z.drawImage(src, (w - sw) / 2 / by, (t - sh) / 2 / by, sw / by, sh / by);
    x.drawImage(s, 0, 0, w, t);
  } else x.drawImage(src, (w - sw) / 2, (t - sh) / 2, sw, sh);
  return x.getImageData(0, 0, out.width, out.height).data;
}
const light = (d, i) => (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;

/** Where the darkest and lightest few per cent of some tones end. */
function ends(tone, want, low, high) {
  const bins = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < tone.length; i++) if (!want || want[i * 4 + 3] > 200) {
    bins[clamp(tone[i] * 255, 0, 255) | 0]++;
    n++;
  }
  let lo = 0, hi = 255, a = 0, b = 0;
  while (lo < 250 && (a += bins[lo]) < n * low) lo++;
  while (hi > lo + 4 && (b += bins[hi]) < n * high) hi--;
  return [lo / 255, hi / 255];
}
const average = (tone, want) => {
  let sum = 0, n = 0;
  for (let i = 0; i < tone.length; i += 3) if (!want || want[i * 4 + 3] > 200) {
    sum += tone[i];
    n++;
  }
  return n ? sum / n : 0.5;
};

/**
 * Print a negative onto a new canvas of w by t pixels. cell: the screen's pitch in pixels. ink: [r, g, b]. The result is only ink;
 * whatever paper it's laid on shows through.
 */
export function plate(neg, w, t, cell, ink = [20, 18, 22]) {
  const { scene, cut } = develop(neg), out = canvas(w, t), x = out.getContext('2d'), img = x.createImageData(out.width, out.height), d = img.data;
  w = out.width;
  t = out.height;
  const n = w * t, B = lay(scene, w, t, cell * 0.5), wide = lay(scene, w, t, w / 14), F = lay(cut, w, t), glow = lay(cut, w, t, w / 24), near = lay(cut, w, t, w / 60), back = new Float32Array(n), front = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4, l = light(B, o), f = light(F, o);
    back[i] = l + (l - light(wide, o)) * 0.5;          // the scene's big shapes stay apart from each other
    front[i] = f;
  }
  const [b0, b1] = ends(back, null, 0.02, 0.02), [f0, f1] = ends(front, F, 0.03, 0.03);
  for (let i = 0; i < n; i++) {
    back[i] = clamp((back[i] - b0) / (b1 - b0));
    front[i] = clamp((front[i] - f0) / (f1 - f0));
  }
  const bg = clamp(Math.log(0.5) / Math.log(clamp(average(back), 0.05, 0.95)), 0.4, 1.7), fg = clamp(Math.log(0.53) / Math.log(clamp(average(front, F), 0.05, 0.95)), 0.35, 1.6);
  const f = (Math.PI * 2) / cell, c = Math.SQRT1_2, edge = Math.min(0.5, 1.5 / cell);
  for (let y = 0, i = 0; y < t; y++) for (let q = 0; q < w; q++, i++) {
    const o = i * 4, there = F[o + 3] / 255, u = q / w - 0.5, v = y / t - 0.5;
    // behind: kept in the light half, paler still around the people, and burnt in towards the corners
    let l = 0.27 + 0.6 * back[i] ** bg;
    l += (0.97 - l) * clamp(glow[o + 3] / 255 * 1.5 + near[o + 3] / 255 * 0.5) * 0.72;
    l *= 1 - 0.34 * soft(0.34, 0.8, Math.hypot(u, v * 0.9));
    let line = 0;
    if (there > 0.02) {
      let p = front[i] ** fg;
      p = clamp(p + (p - 0.5) * 0.35);                 // people get the whole range, and a push
      l += (p - l) * there;
      line = there * (1 - soft(0.1, 0.24, light(F, o)));
    }
    const screen = 0.5 + 0.25 * (Math.cos((q + y) * c * f) + Math.cos((q - y) * c * f)), dot = l > 0.93 ? 0 : clamp((screen - (0.04 + 0.96 * l)) / edge + 0.5);
    d[o] = ink[0];
    d[o + 1] = ink[1];
    d[o + 2] = ink[2];
    d[o + 3] = 255 * Math.max(dot, line);
  }
  x.putImageData(img, 0, 0);
  return out;
}
