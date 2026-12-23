// The departures board: a row of split-flap cells. Set it to some words and only the cells that differ turn over, left to right, each
// falling about its middle the way the big year on the stage does. One canvas a row, drawn only while something is turning.
import { calm, h } from './dom.js';

const FACE = "Anton, 'Arial Narrow', Impact, sans-serif";
const WIDE = 0.72, GAP = 0.06, TALL = 1.34;            // a cell's size, in ems
const TURN = 118;                                      // milliseconds for one flap to fall
const TONES = { paper: '#f5f3ef', hot: '#ff5a1f', yes: '#3ddc97', no: '#ff8a80', dim: '#8f8b83', left: '#4cc9f0' };
const UPPER = '#2a2824', LOWER = '#1b1a17', SLOT = '#050505', PIN = '#6b675f', EDGE = 'rgba(245, 243, 239, 0.13)';

let ready = false;
const loaded = typeof document !== 'undefined' && document.fonts
  ? document.fonts.load('400 40px Anton', 'A0').then(() => { ready = true; }, () => { ready = true; }) : Promise.resolve();

// ---------------------------------------------------------------- the painted tiles, one small canvas for each character, size and colour
const tiles = new Map();
function tile(ch, tone, w, tall, em) {
  const key = `${ready}|${ch}|${tone}|${w}|${tall}`;
  let c = tiles.get(key);
  if (c) return c;
  if (tiles.size > 700) tiles.clear();
  c = document.createElement('canvas');
  c.width = w;
  c.height = tall;
  const x = c.getContext('2d'), mid = Math.round(tall / 2), r = Math.max(1, em * 0.045);
  x.beginPath();
  x.roundRect ? x.roundRect(0, 0, w, tall, r) : x.rect(0, 0, w, tall);
  x.clip();
  x.fillStyle = UPPER;
  x.fillRect(0, 0, w, mid);
  x.fillStyle = LOWER;
  x.fillRect(0, mid, w, tall - mid);
  x.fillStyle = EDGE;                                  // the light catches the top of each flap
  x.fillRect(0, 0, w, Math.max(1, Math.round(em * 0.022)));
  if (ch !== ' ') {
    x.font = `400 ${em}px ${FACE}`;
    x.textAlign = 'center';
    x.fillStyle = TONES[tone] || tone;
    const squeeze = Math.min(1, (w * 0.86) / x.measureText(ch).width);
    x.translate(w / 2, mid + em * 0.43);
    x.scale(squeeze, 1);
    x.fillText(ch, 0, 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  const line = Math.max(1, Math.round(tall * 0.022)), pin = Math.max(1, Math.round(em * 0.045));
  if (em > 26) {
    x.fillStyle = SLOT;
    x.fillRect(0, mid - Math.floor(line / 2), w, line);
    x.fillStyle = PIN;
    x.fillRect(0, mid - pin, pin, pin * 2);
    x.fillRect(w - pin, mid - pin, pin, pin * 2);
  } else {                                             // small type would lose its middle: the crease only just shows on it
    x.fillStyle = 'rgba(5, 5, 5, 0.34)';
    x.fillRect(0, mid, w, 1);
  }
  tiles.set(key, c);
  return c;
}

// ---------------------------------------------------------------- one clock for every board that's moving
const moving = new Set();
let frame = 0;
function run(now) {
  for (const b of moving) if (!b.draw(now)) moving.delete(b);
  frame = moving.size ? requestAnimationFrame(run) : 0;
}

export class Flaps {
  /**
   * n cells. tone: the colour of the characters. align: which end words start from. turns: how many other characters each cell shows on
   * the way (a real board riffles through a few). bare: empty cells show nothing at all. onturn: called as flaps start to fall.
   */
  constructor(n, { cls = '', tone = 'paper', align = 'left', turns = 1, stagger = 26, text = '', label = true, bare = false, onturn } = {}) {
    this.n = n;
    this.bare = bare;
    this.tone = tone;
    this.align = align;
    this.turns = turns;
    this.stagger = stagger;
    this.onturn = onturn;
    this.cells = Array.from({ length: n }, () => ({ now: ' ', was: ' ', tone, wasTone: tone, queue: [], at: 0, live: false, dirty: true }));
    this.canvas = h('canvas', { 'aria-hidden': 'true' });
    this.el = h('span.flaps' + (cls ? '.' + cls : ''), label ? { role: 'img' } : { 'aria-hidden': 'true' }, this.canvas);
    this.el.style.width = `${n * (WIDE + GAP) - GAP}em`;
    this.el.style.height = `${TALL}em`;
    this.label = label;
    this.text = null;
    this.w = 0;
    new ResizeObserver(() => this.layout()).observe(this.el);
    if (!ready) loaded.then(() => this.layout(true));
    this.set(text, { now: true });
  }

  /** Show some words. tone recolours them; now: don't turn, just change; turns: riffle through this many on the way. */
  set(text, { tone = this.tone, now = false, turns = this.turns } = {}) {
    text = String(text);
    if (text === this.text && tone === this.shown) return this;
    this.text = text;
    this.shown = tone;
    if (this.label) this.el.setAttribute('aria-label', text.trim());
    const up = text.toUpperCase().slice(0, this.n), line = this.align === 'right' ? up.padStart(this.n) : up.padEnd(this.n);
    const still = now || calm() || !this.w, t = performance.now();
    let k = 0;
    for (let i = 0; i < this.n; i++) {
      const c = this.cells[i], ch = line[i], end = c.queue.length ? c.queue[c.queue.length - 1] : c.now;
      if (ch === end && (tone === c.tone || ch === ' ')) continue;
      if (still) {
        c.now = c.was = ch;
        c.tone = c.wasTone = tone;
        c.queue.length = 0;
        c.live = false;
        c.dirty = true;
        continue;
      }
      c.queue = riffle(c.now, ch, turns);
      c.next = tone;
      if (!c.live) {
        c.live = true;
        c.at = t + k * this.stagger;
        step(c);
      }
      k++;
    }
    if (still) this.draw(0);
    else if (k) {
      moving.add(this);
      if (!frame) frame = requestAnimationFrame(run);
      if (this.onturn) this.onturn(k);
    }
    return this;
  }

  /** Fit the canvas to the element's size on screen. */
  layout(force = false) {
    const em = parseFloat(getComputedStyle(this.el).fontSize), dpr = Math.min(3, window.devicePixelRatio || 1), size = em * dpr;
    if (!size || (size === this.size && !force)) return;
    this.size = size;
    this.w = Math.round(size * WIDE);
    this.tall = Math.round(size * TALL);
    this.step = Math.round(size * (WIDE + GAP));
    this.canvas.width = this.step * this.n;
    this.canvas.height = this.tall;
    this.canvas.style.width = `${this.canvas.width / dpr}px`;
    this.canvas.style.height = `${this.tall / dpr}px`;
    for (const c of this.cells) c.dirty = true;
    this.draw(performance.now());
  }

  /** Paint whatever has changed. Returns whether anything is still turning. */
  draw(now) {
    if (!this.w) return false;
    const x = this.canvas.getContext('2d');
    let live = false;
    for (let i = 0; i < this.n; i++) {
      const c = this.cells[i];
      if (c.live) {
        while (c.live && now - c.at >= TURN) {
          c.at += TURN;
          if (c.queue.length) step(c);
          else {
            c.live = false;
            c.was = c.now;
            c.wasTone = c.tone;
          }
        }
        c.dirty = true;
        live = live || c.live;
      }
      if (!c.dirty) continue;
      c.dirty = false;
      this.paint(x, c, i * this.step, c.live ? Math.max(0, (now - c.at) / TURN) : 1);
    }
    return live;
  }

  /** One cell, t of the way through its fall: the new top is uncovered, the old top drops, then the new bottom lands. */
  paint(x, c, left, t) {
    const { w, tall, size } = this, mid = Math.round(tall / 2), now = tile(c.now, c.tone, w, tall, size);
    if (this.bare && (c.now === ' ' || c.was === ' ')) {
      x.clearRect(left, 0, w, tall);
      if (c.now === ' ' && t >= 1) return;
    }
    if (t >= 1) {
      x.drawImage(now, left, 0);
      return;
    }
    const was = tile(c.was, c.wasTone, w, tall, size);
    x.drawImage(now, 0, 0, w, mid, left, 0, w, mid);
    x.drawImage(was, 0, mid, w, tall - mid, left, mid, w, tall - mid);
    const first = t < 0.5, k = first ? 1 - (t * 2) ** 2 : 1 - (2 - t * 2) ** 2, part = Math.max(1, Math.round((first ? mid : tall - mid) * k));
    if (first) x.drawImage(was, 0, 0, w, mid, left, mid - part, w, part);
    else x.drawImage(now, 0, mid, w, tall - mid, left, mid, w, part);
    x.fillStyle = `rgba(0, 0, 0, ${(0.5 * (1 - k)).toFixed(2)})`;
    x.fillRect(left, first ? mid - part : mid, w, part);
  }
}

function step(c) {
  c.was = c.now;
  c.wasTone = c.tone;
  c.now = c.queue.shift();
  c.tone = c.next;
}
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVY', DIGITS = '0123456789';
/** The characters a cell passes on its way to `to`: digits count up, letters riffle. */
function riffle(from, to, turns) {
  const list = [], set = DIGITS.includes(to) ? DIGITS : LETTERS, at = set.indexOf(to);
  if (to !== ' ' && at >= 0) for (let i = Math.min(turns, 6); i > 0; i--) {
    const ch = set[(at - i + set.length) % set.length];
    if (ch !== from) list.push(ch);
  }
  list.push(to);
  return list;
}
