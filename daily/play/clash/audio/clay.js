// The tools. A sound is shaped once, sample by sample; playing it is then plain arithmetic, at a tenth of what audio nodes would cost.
const TAU = Math.PI * 2, rnd = Math.random;
const decay = (t60, rate) => 10 ** (-3 / (t60 * rate));
/** Where a path of values has got to, x of the way along it, in equal ratios. A plain number stays put. */
export const along = (path, x) => {
  if (!path.length) return path;
  const p = Math.min(1, x) * (path.length - 1), i = Math.min(p | 0, path.length - 2);
  return path[i] * (path[i + 1] / path[i]) ** (p - i);
};

/**
 * Something being shaped. In here levels (g) are in hundredths and times in thousandths of a second. t60: how long it takes to die by
 * 60 dB. f: hertz, or a path of them, taken in `glide`. a, h, at: how long it takes to come up, is held, and waits.
 */
export class Clay {
  constructor(length, sr) {
    this.sr = sr;
    this.ms = sr / 1000;
    this.d = new Float32Array(length * this.ms);
  }
  /** Decaying sine waves, [f, t60, g, phase]. Which ones, and how fast each dies, is what makes wood wood. */
  ring(modes, k = 1, at = 0) {
    const { d, sr, ms } = this, from = Math.round(at * ms);
    for (const [f, t60, g, phase = 0] of modes) {
      if (f * k > sr * 0.45) continue;
      const r = decay(t60, ms), w = TAU * f * k / sr, c = 2 * r * Math.cos(w), end = Math.min(d.length, from + t60 * 1.7 * ms);
      let was = g / 100 * Math.sin(phase - w) / r, now = g / 100 * Math.sin(phase);
      for (let i = from; i < end; i++) {
        d[i] += now;
        const next = c * now - r * r * was;
        was = now;
        now = next;
      }
    }
    return this;
  }
  add(source, g, t60, { a = 0.5, h = 0, at = 0 }) {
    const { d, ms } = this, from = Math.round(at * ms), n = Math.min(d.length - from, (a + h + t60 * 1.6) * ms), r = decay(t60, ms);
    for (let i = 0, e = g / 100; i < n; i++) {
      const t = i / ms;
      d[from + i] += source(t) * e * Math.min(1, t / a);
      if (t > a + h) e *= r;
    }
    return this;
  }
  /** Noise through a filter. */
  burst(g, t60, f, { type = 'band', q = 0.7, glide = t60, ...o } = {}) {
    const filter = new Filter(type, q, this.sr);
    let i = 0;
    return this.add(t => {
      if (!(i++ & 15)) filter.tune(along(f, t / glide));
      return filter.run(rnd() * 2 - 1);
    }, g, t60, o);
  }
  tone(g, t60, f, { wave = Math.sin, glide = 100, ...o } = {}) {
    let phase = 0;
    return this.add(t => wave(phase += TAU * along(f, t / glide) / this.sr), g, t60, o);
  }
  /** Single samples at random, `rate` a second to begin with. */
  sparks(t60, rate) {
    const r = decay(t60, this.ms);
    let e = 1;
    return this.each(x => {
      e *= r;
      return rnd() * this.sr < rate * (0.2 + e) ? x + (rnd() * 2 - 1) * e ** 0.6 * rnd() : x;
    });
  }
  filter(type, f, q = 0.7) {
    const filter = new Filter(type, q, this.sr).tune(f);
    return this.each(x => filter.run(x));
  }
  /** Several band filters side by side, [f, q, g], as in a throat. */
  bands(list) {
    const all = list.map(([f, q]) => new Filter('band', q, this.sr).tune(f));
    return this.each(x => all.reduce((sum, b, i) => sum + b.run(x) * list[i][2], 0));
  }
  /** Round the peaks and add harmonics, so that a low note is heard on a small speaker. */
  drive(k) {
    return this.each(x => Math.tanh(x * k));
  }
  each(f) {
    this.d = this.d.map(f);
    return this;
  }
}

/** A state-variable filter, which can be retuned as it runs. */
class Filter {
  constructor(type, q, sr) {
    const k = 1 / q;
    [this.low, this.band, this.dry] = { low: [1, 0, 0], band: [0, k, 0], high: [-1, -k, 1] }[type];
    Object.assign(this, { k, sr, s1: 0, s2: 0, a1: 0, a2: 0, a3: 0 });
  }
  tune(f) {
    const w = Math.tan(Math.PI * Math.min(f / this.sr, 0.45));
    this.a1 = 1 / (1 + w * (w + this.k));
    this.a2 = w * this.a1;
    this.a3 = w * this.a2;
    return this;
  }
  run(x) {
    const v = x - this.s2, band = this.a1 * this.s1 + this.a2 * v, low = this.s2 + this.a2 * this.s1 + this.a3 * v;
    this.s1 = 2 * band - this.s1;
    this.s2 = 2 * low - this.s2;
    return this.low * low + this.band * band + this.dry * x;
  }
}

/** How strong the loudest tenth of a second is, the highs counting for more, as they do to ears. */
function strength(d, sr, loop) {
  const n = Math.min(loop ? d.length : Infinity, Math.round(sr / 10)), a = 1 - Math.exp(-TAU * 1200 / sr), w = d.slice();
  let low = 0, sum = 0, top = 1e-9;
  for (let i = 0; i < d.length; i++) {
    low += (d[i] - low) * a;
    w[i] = (1.58 * d[i] - 0.58 * low) ** 2;
    sum += w[i] - (i < n ? 0 : w[i - n]);
    top = Math.max(top, sum);
  }
  return Math.sqrt(top / n);
}

/** The shelf of things, all as strong as each other, made when they're first asked for or when there's a moment to spare. */
export class Bank {
  constructor(rate, things) {
    Object.assign(this, { rate, things, made: {}, todo: Object.keys(things) });
  }
  get(name) {
    return this.made[name] || (this.made[name] = this.make(...this.things[name]));
  }
  /** a and b are its left and right, the same if it's mono. */
  make(length, shape, { f = 0, wide = false, sr = this.rate, loop = false } = {}) {
    const [a, b = a] = (wide ? [0, 1] : [0]).map(() => {
      const c = new Clay(length, sr);
      shape(c);
      const { d } = c, n = d.length, out = loop ? n : n - sr * 0.008, k = 0.0945 / strength(d, sr, loop), all = new Float32Array(n + 1);
      for (let i = 0; i < n; i++) all[i] = d[i] * k * (i > out ? (n - i) / (n - out) : 1);
      all[n] = loop ? all[0] : 0; // one more, to read across the end
      return all;
    });
    return { a, b, sr, f, loop };
  }
  /** Get ahead, for up to so many milliseconds. */
  stock(ms) {
    for (const end = performance.now() + ms; this.todo.length && performance.now() < end;) this.get(this.todo.shift());
  }
}

/** One playing of a thing, in a mix that runs at sr frames a second. */
export class Take {
  /**
   * f tunes it, in hertz; rate just speeds it up. In seconds: at is when it starts; a, h, d how long it takes to come up, is held, and
   * takes to die. Give it a bend, and that's called as it goes, with the seconds since it started, to change its rate and level.
   */
  constructor(thing, sr, { rate = 1, f = 0, g = 1, at = 0, a = 0, h = Infinity, d = 0.15 }, right = false) {
    const data = right ? thing.b : thing.a, size = data.length - 1, pace = (f ? f / thing.f : rate) * thing.sr / sr;
    const rise = Math.round(a * sr), hold = Math.round(h * sr), { loop } = thing;
    Object.assign(this, { data, loop, sr, size, pace, rate: pace, level: g, rise, span: rise, hold, bend: null });
    this.at = Math.round(at * sr);
    this.x = 0;
    this.k = decay(d, sr);
    this.g = rise ? 0 : 1;
    this.lasts = Math.min(loop ? Infinity : size / pace, rise + hold + d * sr); // in frames
  }
  /** Add the next n frames of it to a mix. False when it's over. */
  play(mix, n) {
    let on = true;
    for (let i = 0, to; on && i < n; i = to) {
      to = this.bend ? Math.min(n, i + 64) : n;
      if (this.bend) this.bend((i - this.at) / this.sr);
      on = this.run(mix, Math.max(i, this.at), to);
    }
    this.at -= n;
    return on;
  }
  /** In stretches where the envelope, g, is only multiplied by m and has c added. */
  run(mix, i, to) {
    const { data, size, level, rate } = this;
    let { x, g } = this;
    while (i < to) {
      if (x >= size) {
        if (!this.loop) return false;
        x -= size;
      }
      const part = this.rise > 0 ? 'rise' : this.hold > 0 ? 'hold' : '', m = part ? 1 : this.k, c = part === 'rise' ? 1 / this.span : 0;
      const n = Math.min(to - i, Math.ceil((size - x) / rate), part ? this[part] : Infinity);
      for (const end = i + n; i < end; i++) {
        const j = x | 0;
        mix[i] += (data[j] + (data[j + 1] - data[j]) * (x - j)) * g * level;
        x += rate;
        g = g * m + c;
      }
      if (part) this[part] -= n;
      else if (g < 5e-4) return false;
    }
    this.x = x;
    this.g = g;
    return true;
  }
}
