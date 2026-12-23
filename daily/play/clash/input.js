// Keyboards, gamepads, a mouse button and the touch controls, turned into the game's input bits. Each seat in a match listens to one
// device, except that somebody playing alone may use any of them at any moment; the interface shows the keys of whichever was used last.
import { IN } from './data.js';

const { LEFT, RIGHT, UP, DOWN, JUMP, ATTACK, S1, S2, S3, ULT, DASH, USE, PICK1, PICK2, PICK3, PING, YES, NO } = IN;

// Physical keys (KeyboardEvent.code), so the layout sits under the same fingers on every keyboard.
const ONE = { KeyA: LEFT, KeyD: RIGHT, KeyW: UP, KeyS: DOWN, Space: JUMP, KeyJ: ATTACK, KeyK: S1, KeyL: S2, KeyI: S3, KeyU: ULT, ShiftLeft: DASH, KeyF: USE,
  Digit1: PICK1, Digit2: PICK2, Digit3: PICK3, KeyG: PING, KeyY: YES, KeyN: NO };
// Playing alone, the arrows work too, with everything else under the left hand.
const ALONE = { ...ONE, ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN, KeyX: ATTACK, KeyZ: ATTACK, KeyQ: S1, KeyE: S2, KeyR: S3, KeyC: ULT, ShiftRight: DASH };
// The second player on the same keyboard. Never Ctrl: with the first player's W it closes the tab.
const NUMPAD = { ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN, Numpad0: JUMP, Numpad1: ATTACK, Numpad2: S1, Numpad3: S2, Numpad5: S3, Numpad6: ULT, Numpad4: DASH,
  Numpad8: USE, Numpad7: PICK1, Numpad9: PICK2, NumpadAdd: PICK3, NumpadMultiply: YES, NumpadSubtract: NO };
const LAPTOP = { ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN, ShiftRight: JUMP, Slash: ATTACK, Period: S1, Comma: S2, Quote: S3, Semicolon: ULT, Enter: DASH,
  BracketRight: USE, Digit8: PICK1, Digit9: PICK2, Digit0: PICK3, Minus: YES, Equal: NO };

const NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Slash: '/', Period: '.', Comma: ',', Quote: "'", Semicolon: ';',
  Enter: 'Enter', BracketRight: ']', Minus: '-', Equal: '=', NumpadAdd: 'Num +', NumpadMultiply: 'Num *', NumpadSubtract: 'Num -' };
const PARTS = { left: LEFT, right: RIGHT, up: UP, down: DOWN, jump: JUMP, attack: ATTACK, s1: S1, s2: S2, s3: S3, ult: ULT, dash: DASH, use: USE, pick1: PICK1, pick2: PICK2, pick3: PICK3, yes: YES, no: NO, ping: PING };
const ARROWS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', attack: 'KeyX', s1: 'KeyQ', s2: 'KeyE', s3: 'KeyR', ult: 'KeyC' };

const FACE = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'], sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2'], nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR'] };
const brand = id => (/054c|dualshock|dualsense|playstation/i.test(id) ? 'sony' : /057e|nintendo|switch|joy-con/i.test(id) ? 'nintendo' : 'xbox');
const DEAD = 0.42, FLICK = 0.62;
const TYPING = 'input, textarea, select, [contenteditable]';

export class Input {
  /** root: the game's element. onmenu(action, device): up, down, left, right, ok, back, start. ondevice(): the labels may have changed. */
  constructor(root, { onmenu = () => {}, ondevice = () => {}, onany = () => {} } = {}) {
    Object.assign(this, { root, onmenu, ondevice, onany });
    this.live = false;                                 // a match is on and running: the game's keys belong to it
    this.seats = [{ slot: 0, device: 'any' }];
    this.down = new Set();
    this.device = 'keys';                              // 'keys', 'pad' or 'touch': what was used last
    this.arrows = false;                               // which hand is on the movement keys
    this.padId = 0;
    this.pads = [];
    this.touch = 0;
    this.mouse = 0;
    this.tapjump = false;
    this.numpad = true;
    this.upAt = 0;
    this.choosing = new Set();                         // slots with cards or a pad's choices in front of them, for the pad's LB
    this.hear = null;                                  // in the menus: a function shown every key first; true means it used it
    this.off = [];
    const on = (el, type, fn, opts) => {
      el.addEventListener(type, fn, opts);
      this.off.push(() => el.removeEventListener(type, fn, opts));
    };
    on(window, 'keydown', e => this.key(e, true), true);
    on(window, 'keyup', e => this.key(e, false), true);
    on(window, 'blur', () => this.clear());
    on(window, 'gamepadconnected', e => this.plugged(e.gamepad));
    on(window, 'gamepaddisconnected', e => { this.pads[e.gamepad.index] = null; });
    this.names = null;
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(m => {
      this.names = m;
      this.ondevice();
    }, () => {});
  }

  clear() {
    this.down.clear();
    this.touch = this.mouse = 0;
  }
  destroy() {
    for (const f of this.off) f();
    this.off.length = 0;
  }

  // ---------------------------------------------------------------- keys
  key(e, on) {
    if (!on) {
      this.down.delete(e.code);
      if (this.ate === e.code) e.preventDefault();     // a space bar let go would press the button in focus
      this.ate = '';
      return;
    }
    const inside = this.root.contains(document.activeElement);
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target.matches && e.target.matches(TYPING) && !(this.live && inside))) return;
    if (e.isTrusted) this.onany();
    if (this.live) {
      if (e.code === 'Escape' || (e.code === 'KeyP' && !e.repeat)) {
        e.preventDefault();
        this.onmenu('start', 'keys');
        return;
      }
      if (!this.known(e.code)) return;
      e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      const map = ALONE[e.code];
      if (map & (LEFT | RIGHT | UP | DOWN) && this.seats.length === 1) this.lean(e.code.startsWith('Arrow'));
      this.used('keys');
      return;
    }
    if (!inside) return;
    if (this.hear && this.hear(e)) {                   // a screen that wants every key: people taking their seats
      this.ate = e.code;
      e.preventDefault();
      return;
    }
    const act = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'back', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }[e.code];
    if (act && this.onmenu(act, 'keys', e) !== false) e.preventDefault();
  }
  known(code) {
    return this.seats.some(s => this.mapFor(s)[code]);
  }
  mapFor(seat) {
    return seat.device === 'any' ? ALONE : seat.device === 'keys1' ? ONE : seat.device === 'keys2' ? (this.numpad ? NUMPAD : LAPTOP) : NOTHING;
  }
  lean(arrows) {
    if (this.arrows === arrows) return;
    this.arrows = arrows;
    this.ondevice();
  }
  used(device) {
    if (this.device === device) return;
    this.device = device;
    this.ondevice();
  }

  // ---------------------------------------------------------------- gamepads
  plugged(pad) {
    this.pads[pad.index] = { bits: 0, was: 0, repeat: 0, kind: brand(pad.id), pad };
  }
  /** Read the gamepads once a frame. */
  poll(now) {
    if (!navigator.getGamepads || !this.pads.length) return;
    const list = navigator.getGamepads();
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (!g || !g.connected) continue;
      const p = this.pads[i] || (this.plugged(g), this.pads[i]), was = p.buttons || 0;
      let raw = 0;
      for (let b = 0; b < Math.min(17, g.buttons.length); b++) if (g.buttons[b].pressed || g.buttons[b].value > 0.4) raw |= 1 << b;
      const ax = g.axes[0] || 0, ay = g.axes[1] || 0, cx = g.axes[2] || 0, cy = g.axes[3] || 0;
      const x = (ax > DEAD || raw & 1 << 15 ? 1 : 0) - (ax < -DEAD || raw & 1 << 14 ? 1 : 0), y = (ay < -DEAD || raw & 1 << 12 ? 1 : 0) - (ay > DEAD || raw & 1 << 13 ? 1 : 0);
      p.buttons = raw;
      p.pad = g;
      if ((raw & ~was) || x || y) {
        this.padId = i;
        this.used('pad');
        this.onany();
      }
      p.bits = this.padBits(raw, x, y, cx, cy, i);
      if (this.live) {
        if (raw & ~was & 1 << 9) this.onmenu('start', 'pad' + i);
      } else this.padMenu(p, raw & ~was, x, y, now, i);
    }
  }
  padBits(b, x, y, cx, cy, i) {
    const seat = this.seats.find(s => s.device === 'pad' + i || s.device === 'any'), on = n => (b >> n) & 1;
    let bits = (x < 0 ? LEFT : 0) | (x > 0 ? RIGHT : 0) | (y > 0 ? UP : 0) | (y < 0 ? DOWN : 0);
    if (on(12) && !x) bits |= USE;
    const cards = on(4) && seat && this.choosing.has(seat.slot);
    if (cards) bits |= (on(2) ? PICK1 : 0) | (on(3) ? PICK2 : 0) | (on(1) ? PICK3 : 0);
    else bits |= (on(2) ? ATTACK : 0) | (on(1) ? S1 : 0) | (on(3) ? S2 : 0) | (on(4) ? DASH : 0);
    bits |= (on(0) ? JUMP : 0) | (on(5) ? S3 : 0) | (on(7) ? ULT : 0) | (on(6) ? DASH : 0) | (on(8) ? PING : 0);
    if (Math.max(Math.abs(cx), Math.abs(cy)) > FLICK) bits |= (Math.abs(cy) > Math.abs(cx) ? cy < 0 : cx > 0) ? YES : NO;
    return bits;
  }
  /** A gamepad in the menus: directions repeat while held. */
  padMenu(p, press, x, y, now, i) {
    const dir = y > 0 ? 'up' : y < 0 ? 'down' : x < 0 ? 'left' : x > 0 ? 'right' : '';
    if (dir !== p.dir) {
      p.dir = dir;
      p.repeat = now + 360;
      if (dir) this.onmenu(dir, 'pad' + i);
    } else if (dir && now > p.repeat) {
      p.repeat = now + 110;
      this.onmenu(dir, 'pad' + i);
    }
    if (press & 1) this.onmenu('ok', 'pad' + i);
    if (press & 2) this.onmenu('back', 'pad' + i);
    if (press & 1 << 9) this.onmenu('start', 'pad' + i);
    if (press & 1 << 4) this.onmenu('prev', 'pad' + i);
    if (press & 1 << 5) this.onmenu('next', 'pad' + i);
  }
  rumble(seat, strength) {
    const i = seat.device === 'any' ? (this.device === 'pad' ? this.padId : -1) : seat.device.startsWith('pad') ? +seat.device[3] : -1, p = i >= 0 && this.pads[i], v = p && p.pad.vibrationActuator;
    if (v && v.playEffect) v.playEffect('dual-rumble', { duration: 60 + 160 * strength, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.7) }).catch(() => {});
  }

  // ---------------------------------------------------------------- what a seat is pressing
  bits(seat, now) {
    let b = 0;
    if (seat.device.startsWith('pad')) {
      const p = this.pads[+seat.device[3]];
      return p ? p.bits : 0;
    }
    const map = this.mapFor(seat);
    for (const code of this.down) b |= map[code] || 0;
    if (this.tapjump) b |= this.tap(b, now);
    if (seat.device === 'any') {
      b |= this.touch | this.mouse;
      for (const p of this.pads) if (p) b |= p.bits;
    } else if (seat.device === 'touch') b |= this.touch;
    return b;
  }
  /** Up on its own is a jump; up with an attack stays an upward attack, so wait a moment to see which it is. */
  tap(bits, now) {
    if (!(bits & UP)) {
      this.upAt = 0;
      return 0;
    }
    if (!this.upAt) this.upAt = bits & (ATTACK | S1 | S2 | S3 | ULT | DASH) ? Infinity : now;
    if (bits & ATTACK && now - this.upAt < 70) this.upAt = Infinity;
    return now - this.upAt >= 70 ? JUMP : 0;
  }

  // ---------------------------------------------------------------- what to call each button on screen
  /** The name of a button for a seat, on the device it's using: label(seat, 'jump') is 'Space', 'A' or ''. */
  label(seat, part) {
    const pad = seat.device.startsWith('pad') ? this.pads[+seat.device[3]] : seat.device === 'any' && this.device === 'pad' ? this.pads[this.padId] : null;
    if (pad) return padLabel(FACE[pad.kind], part);
    if (seat.device === 'touch' || (seat.device === 'any' && this.device === 'touch')) return '';
    if (part === 'move') return `${this.label(seat, 'left')} ${this.label(seat, 'right')}`;
    const map = this.mapFor(seat);
    let code = seat.device === 'any' && this.arrows ? ARROWS[part] : null;
    if (!code) code = Object.keys(map).find(k => map[k] === PARTS[part]);
    return this.nameOf(code);
  }
  nameOf(code) {
    if (!code) return '';
    if (NAMES[code]) return NAMES[code];
    if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
    const own = this.names && this.names.get(code);
    return own ? own.toUpperCase() : code.replace(/^Key|^Digit/, '');
  }
}
const NOTHING = {};

function padLabel(f, part) {
  return { move: 'Stick', left: '←', right: '→', up: '↑', down: '↓', jump: f[0], s1: f[1], attack: f[2], s2: f[3], s3: f[5], ult: f[7], dash: f[6], use: 'D-pad ↑', yes: 'R-stick ↑', no: 'R-stick ↓',
    pick1: `${f[4]}+${f[2]}`, pick2: `${f[4]}+${f[3]}`, pick3: `${f[4]}+${f[1]}`, ping: 'View' }[part] || '';
}

/** Every control a device has, for the How to play page: [what it does, its keys]. */
export function controlsFor(input, seat) {
  const l = p => input.label(seat, p), pad = seat.device.startsWith('pad');
  return [['Move', pad ? 'Left stick or d-pad' : `${l('up')} ${l('left')} ${l('down')} ${l('right')}`], ['Jump, twice in the air', l('jump')], ['Attack, hold to smash', l('attack')], ['Three powers', `${l('s1')} ${l('s2')} ${l('s3')}`],
    ['Ultimate', l('ult')], ['Dodge', l('dash')], ['Use your Core', l('use')], ['Pick a card or a building', `${l('pick1')} ${l('pick2')} ${l('pick3')}`], ['Call a forecast', `${l('yes')} or ${l('no')}`]];
}
