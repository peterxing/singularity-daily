// The rendered portraits: heads.webp is all eight in a row (see clash.css, .head), <hero>.webp is the whole hero.
import { HEROES, HERO_KEYS } from '../data.js';
import { h } from './dom.js';

/** A hero's head on its own colour. flip: facing left. color: put another colour behind it. */
export function head(hero, { flip = false, color, cls = '', label } = {}) {
  const el = h('i.head' + (cls ? '.' + cls : ''), label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' });
  setHead(el, hero, { flip, color });
  return el;
}
/** Show another hero in the same place. */
export function setHead(el, hero, { flip = false, color } = {}) {
  el.style.setProperty('--i', HERO_KEYS.indexOf(hero));
  el.style.setProperty('--c', color || HEROES[hero].color);
  el.classList.toggle('flip', flip);
}
export const portraitUrl = hero => new URL(`../art/${hero}.webp`, import.meta.url).href;
export const portrait = (hero, props) => h('img', { src: portraitUrl(hero), alt: '', draggable: 'false', ...props });
let sheet = null;
/** The heads as an image, for drawing on a canvas. */
export function headSheet() {
  if (!sheet) {
    const img = new Image();
    img.src = new URL('../art/heads.webp', import.meta.url).href;
    sheet = img.decode().then(() => img, () => null);
  }
  return sheet;
}
