// Sharing the future you made: the front page again as a picture the size social sites like, with the timeline along its foot.
import { animate, h, write } from './dom.js';
import { glyph } from './icons.js';
import { copy } from './party.js';
import { plate } from './print.js';
import { shareText } from './story.js';

const W = 1200, H = 630, PAPER = '#f5f3ef', INK = '#0b0b0c', BOARD = '#131211', ORANGE = '#ff5a1f', YES = '#3ddc97', NO = '#ff8a80', URL_ = 'https://peterxing.com/play';
const SERIF = "Newsreader, Georgia, serif", ANTON = "Anton, 'Arial Narrow', Impact, sans-serif", SANS = "'Schibsted Grotesk', system-ui, sans-serif";

/** Break some words into lines no wider than w. */
function lines(x, text, w) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && x.measureText(next).width > w) {
      out.push(line);
      line = word;
    } else line = next;
  }
  return [...out, line];
}
/** The biggest size, from `most` down, at which some words fit in n lines of width w. */
function fit(x, text, font, w, n, most, least) {
  for (let size = most; size > least; size -= 2) {
    x.font = font(size);
    const l = lines(x, text, w);
    if (l.length <= n && l.every(s => x.measureText(s).width <= w)) return { size, l };
  }
  x.font = font(least);
  return { size: least, l: lines(x, text, w).slice(0, n) };
}

/** A whole sentence at the biggest size that fits a space w by t, or null if it would have to be cut. */
function pack(x, text, w, t, most, least) {
  for (let size = most; size >= least; size--) {
    x.font = `500 ${size}px ${SERIF}`;
    const l = lines(x, text, w);
    if (l.length * size * 1.22 <= t) return { size, l };
  }
  return null;
}

/** Draw the card. Resolves with a canvas. */
export async function card(page) {
  await Promise.all([document.fonts.load(`400 40px Anton`), document.fonts.load(`650 40px Newsreader`), document.fonts.load(`500 40px 'Schibsted Grotesk'`)]).catch(() => {});
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), L = 48, R = W - 48, foot = H - 128;
  x.fillStyle = PAPER;
  x.fillRect(0, 0, W, H);
  x.textBaseline = 'alphabetic';

  // the masthead, between its rules
  x.fillStyle = INK;
  x.font = `400 50px ${ANTON}`;
  x.fillText('THE SINGULARITY DAILY', L, 74);
  x.font = `600 21px ${SANS}`;
  x.textAlign = 'right';
  x.fillText(page.edition.date, R, 48);
  x.font = `500 18px ${SANS}`;
  x.fillText(page.edition.daily || page.edition.made, R, 73);
  x.textAlign = 'left';
  x.fillRect(L, 88, R - L, 5);
  x.fillRect(L, 96, R - L, 1);

  // the photograph
  const pw = 440, ph = 330, px = R - pw, py = 118;
  if (page.photo && await page.photo.neg.ready) {
    x.fillStyle = '#e4dfd4';
    x.fillRect(px, py, pw, ph);
    x.drawImage(plate(page.photo.neg, pw * 2, ph * 2, 8.4), px, py, pw, ph);
    x.fillStyle = INK;
    x.font = `500 17px ${SERIF}`;
    const said = lines(x, page.caption, pw);
    x.fillText(said[0], px, py + ph + 23);
  }

  // the headline, as big as it can be while the whole sentence of history still fits under it: never half a sentence
  const wide = page.photo ? px - L - 36 : R - L;
  let big = null, said = null;
  for (let most = 98; !said && most >= 46; most -= 4) {
    big = fit(x, page.headline, s => `650 ${s}px ${SERIF}`, wide, 4, most, 40);
    said = pack(x, page.deck, wide, foot - 24 - py - big.l.length * big.size * 0.93, 26, 20);
  }
  x.fillStyle = INK;
  x.font = `650 ${big.size}px ${SERIF}`;
  x.letterSpacing = '-0.02em';
  let y = py + big.size * 0.72;
  for (const s of big.l) {
    x.fillText(s, L - 2, y);
    y += big.size * 0.93;
  }
  x.letterSpacing = '0px';
  if (said) {
    x.font = `500 ${said.size}px ${SERIF}`;
    y += said.size * 1.15 - big.size * 0.63;           // hung from the headline's last line, whatever size that is
    for (const s of said.l) {
      x.fillText(s, L, y);
      y += said.size * 1.22;
    }
  }

  // the board along the foot: every forecast in order, what happened, and whether you called it
  x.fillStyle = BOARD;
  x.fillRect(0, foot, W, H - foot);
  const { rows } = page, end = 832, n = Math.max(1, rows.length), step = Math.min(46, (end - L) / n), size = Math.min(34, step - 5);
  rows.forEach((r, i) => {
    const sx = L + i * step, sy = foot + 24;
    x.fillStyle = r.yes ? YES : '#2f2c28';
    x.fillRect(sx, sy, size, size);
    x.strokeStyle = r.yes ? INK : NO;
    x.lineWidth = Math.max(2.5, size * 0.11);
    x.beginPath();
    if (r.yes) {
      x.moveTo(sx + size * 0.24, sy + size * 0.52);
      x.lineTo(sx + size * 0.43, sy + size * 0.71);
      x.lineTo(sx + size * 0.77, sy + size * 0.3);
    } else for (const f of [1, -1]) {
      x.moveTo(sx + size * 0.28, sy + size * (f > 0 ? 0.28 : 0.72));
      x.lineTo(sx + size * 0.72, sy + size * (f > 0 ? 0.72 : 0.28));
    }
    x.stroke();
    if (r.call) {                                      // a white foot under the ones you called right
      x.fillStyle = r.right ? PAPER : '#57534c';
      x.fillRect(sx, sy + size + 5, size, 5);
    }
  });
  x.fillStyle = PAPER;
  x.font = `650 22px ${SANS}`;
  if (page.tally) x.fillText(fit(x, page.tally.text, s => `650 ${s}px ${SANS}`, end - L, 1, 23, 15).l[0], L, foot + 105);
  x.fillStyle = ORANGE;
  x.fillRect(868, foot, W - 868, H - foot);
  x.fillStyle = INK;
  x.font = `400 41px ${ANTON}`;
  x.fillText('Make your own', 896, foot + 58);
  x.font = `650 24px ${SANS}`;
  x.fillText('peterxing.com/play', 896, foot + 95);
  return c;
}

export class ShareSheet {
  constructor(game, page) {
    Object.assign(this, { game, page });
    this.words = shareText(page.w, page.info, page.tally);
    this.box = h('div.sh-card', { role: 'img', 'aria-label': `The front page: ${page.headline}` });
    this.link = h('span', null, 'Copy the link');
    this.acts = h('div.sh-acts', null, h('button.plain', { onclick: () => this.save() }, glyph('down'), 'Download the picture'), h('button.plain', { onclick: () => this.copy() }, glyph('copy'), this.link), h('button.plain', { onclick: () => this.back() }, 'Done'));
    this.el = h('section.share', { 'aria-label': 'Share this future' }, h('h2.anton', null, 'Share this future'), this.box, this.acts);
  }
  async enter() {
    animate(this.box, [{ transform: 'translateY(12%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200 });
    const c = await card(this.page);
    this.box.replaceChildren(c);
    this.blob = await new Promise(ok => { c.toBlob(ok, 'image/jpeg', 0.92); });
    const file = new File([this.blob], 'my-future.jpg', { type: 'image/jpeg' });
    this.what = { files: [file], title: 'The Singularity Daily', text: `${this.words} ${URL_}` };
    if (!navigator.canShare || !navigator.canShare(this.what)) return;
    this.acts.prepend(h('button.go', { onclick: () => this.send() }, 'Share it'));
    this.acts.firstChild.focus({ preventScroll: true });
  }
  send() {
    navigator.share(this.what).then(() => this.back(), () => {});
  }
  save() {
    if (!this.blob) return;
    const url = window.URL.createObjectURL(this.blob);
    h('a', { href: url, download: 'my-future.jpg' }).click();
    setTimeout(() => window.URL.revokeObjectURL(url), 5000);
    this.game.click('pick');
  }
  async copy() {
    const ok = await copy(`${this.words} ${URL_}`);
    this.game.click(ok ? 'pick' : 'no');
    write(this.link, ok ? 'Copied, with a few words' : URL_);
  }
  back() {
    this.game.lay(null);
  }
}
