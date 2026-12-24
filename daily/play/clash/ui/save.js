// What the game remembers: settings, the last hero and match, a few counts. All on this device, in localStorage under clash.*.
const PRE = 'clash.';

/** Read a saved object, keeping only fields that exist in `like` and are of the same type. */
export function load(name, like) {
  const out = { ...like };
  try {
    const got = JSON.parse(localStorage.getItem(PRE + name));
    if (got && typeof got === 'object') for (const k in like) if (typeof got[k] === typeof like[k] && got[k] !== null) out[k] = got[k];
  } catch {
    // no storage, or something odd in it: the defaults will do
  }
  return out;
}
export function store(name, value) {
  try {
    localStorage.setItem(PRE + name, JSON.stringify(value));
  } catch {
    // private browsing or full: the game still works, it just forgets
  }
}

export class Memory {
  constructor() {
    this.settings = load('settings', { music: 0.6, effects: 0.9, graphics: 'auto', shake: 1, markers: false, hints: true, tapjump: false, numpad: true });
    this.me = load('me', { hero: 'docket', skin: 0, name: '' });
    this.setup = load('setup', { mode: 'war', map: 'meridian', arena: 'rooftop', level: -1, size: 3, brawlers: 4, versus: '', duel: true });
    this.counts = load('counts', { matches: 0, won: 0, called: 0, right: 0, hinted: 0 });
    this.daily = load('daily', { day: '', won: false, headline: '', right: 0, made: 0, code: '' });
  }
  put(name, values) {
    Object.assign(this[name], values);
    store(name, this[name]);
  }
  /** How good the bots are: what was last chosen, or gentle for a first match and fair after that. */
  get level() {
    return this.setup.level >= 0 ? this.setup.level : this.counts.matches ? 1 : 0;
  }
}

/** Today where the player is, as YYYY-MM-DD. */
export function today(now = new Date()) {
  const two = n => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
/** A whole number from some text, the same everywhere. */
export function seedOf(text) {
  let n = 2166136261;
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
  n ^= n >>> 15;
  n = Math.imul(n, 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) % 0x7fffffff;
}
/** A small seeded generator, for things that must come out the same for everyone on the same day. */
export function dice(seed) {
  let s = seed >>> 0;
  return n => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}
export function shuffled(list, roll) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = roll(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
