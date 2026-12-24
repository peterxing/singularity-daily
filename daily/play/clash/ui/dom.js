// Building and updating the interface: a few small helpers. Text that could come from another player only ever goes through textContent.

/** Make an element: h('button.row.big', { onclick }, 'Play', h('small', null, 'six minutes')). */
export function h(spec, props, ...kids) {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (el.tagName === 'BUTTON') el.type = 'button';
  for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const s in v) el.style.setProperty(s, v[s]);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(3)) if (kid != null && kid !== false) el.append(kid);
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
/** An icon from its markup, on a 24-unit grid. label: what it says to a screen reader (left out, it's decoration). */
export function svg(markup, { box = '0 0 24 24', cls = 'icon', label } = {}) {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', box);
  el.setAttribute('class', cls);
  if (label) {
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', label);
  } else el.setAttribute('aria-hidden', 'true');
  el.innerHTML = markup;
  return el;
}

/** Set an element's text, only if it's different. */
export function write(el, text) {
  if (el.said === text) return;
  el.said = text;
  el.textContent = text;
}
/** Add or remove a class, only if that changes anything. */
export function flag(el, name, on) {
  const key = 'is_' + name;
  if (el[key] === on) return;
  el[key] = on;
  el.classList.toggle(name, on);
}

/** Have a button in a match call fn: the moment a finger lands on it, and on a click from anything else. A phone sends no click while another finger is down, and in a match
 *  the other thumb always is. */
export function press(el, fn) {
  let at = -Infinity;
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    at = e.timeStamp;
    fn();
  });
  el.addEventListener('click', e => { if (e.timeStamp - at > 800) fn(); });   // the same tap can send one as well
  return el;
}

// ---------------------------------------------------------------- words and numbers
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthOf = year => Math.min(11, Math.max(0, Math.floor((year % 1) * 12 + 1e-6)));
/** 'December 2038' from a decimal year, never past the end of the match clock. */
export function longDate(year) {
  const y = Math.min(year, 2040.99);
  return `${MONTHS[monthOf(y)]} ${Math.floor(y)}`;
}
/** 'Dec' and '2038'. */
export const shortDate = year => {
  const y = Math.min(year, 2040.99);
  return [MONTHS[monthOf(y)].slice(0, 3), String(Math.floor(y))];
};
export const percent = p => `${Math.round(p * 100)}%`;
/** A chance the way people say it: 'always', 'never' or '27%'. */
export const sure = p => (p >= 1 ? 'always' : p <= 0 ? 'never' : percent(p));
/** '5 min 42 s' */
export const span = secs => {
  const s = Math.max(0, Math.round(secs)), m = Math.floor(s / 60);
  return m ? `${m} min ${s % 60} s` : `${s} s`;
};
/** '23 December 2026' from anything Date understands, or '' */
export function longDay(when) {
  const d = new Date(when);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** 'a, b and c' */
export const listOf = words => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

// ---------------------------------------------------------------- moving focus by direction, for keys and gamepads
const CAN = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]';
const seen = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
export const focusables = root => [...root.querySelectorAll(CAN)].filter(seen);

/** Put focus on the thing a screen wants first. */
export function focusFirst(root) {
  const el = root.querySelector('[data-first]:not([disabled])') || focusables(root)[0];
  if (el) el.focus({ preventScroll: true });
  return el;
}

/** Move focus to the nearest thing in a direction: left and right are dx, up and down are dy (down is positive). */
export function moveFocus(root, dx, dy) {
  const from = document.activeElement;
  if (!from || !root.contains(from) || from === root) return focusFirst(root);
  const a = from.getBoundingClientRect();
  let best = null, least = Infinity;
  for (const el of focusables(root)) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    const ahead = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
    const mid = dx ? ((b.left + b.right) - (a.left + a.right)) * dx : ((b.top + b.bottom) - (a.top + a.bottom)) * dy;
    if (mid <= 1 || ahead < -Math.min(dx ? a.width : a.height, dx ? b.width : b.height) * 0.6) continue;
    const aside = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
    const off = dx ? Math.abs((b.top + b.bottom) - (a.top + a.bottom)) : Math.abs((b.left + b.right) - (a.left + a.right));
    const cost = Math.max(0, ahead) + aside * 3 + off * 0.12;
    if (cost < least) {
      least = cost;
      best = el;
    }
  }
  if (best) {
    best.focus({ preventScroll: true });
    reveal(best);
  }
  return best;
}

/** Scroll whatever scrolls inside the game so an element can be seen; never the page. */
export function reveal(el) {
  for (let box = el.parentElement; box && !box.classList.contains('clash'); box = box.parentElement) {
    if (box.scrollHeight <= box.clientHeight + 2 || !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
    const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(), pad = 24;
    if (a.top < b.top + pad) box.scrollTop -= b.top + pad - a.top;
    else if (a.bottom > b.bottom - pad) box.scrollTop += a.bottom - b.bottom + pad;
  }
}

/** Play a short animation, unless the player asked for less motion. Resolves when it's done. */
export function animate(el, frames, opts) {
  if (!el.animate || calm()) return Promise.resolve();
  const a = el.animate(frames, { easing: 'cubic-bezier(.2,.9,.25,1)', duration: 180, ...opts });
  return a.finished.catch(() => {});
}
const quiet = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
/** Whether the player's system asks for less motion. */
export const calm = () => quiet.matches;
export const wait = ms => new Promise(ok => setTimeout(ok, ms));
