// The effects sheet: every little picture the fight throws around, drawn once onto a canvas in white and greys so it can be tinted.
import { texture } from './signs.js';

const TAU = Math.PI * 2, S = 128;
const blob = (c, pts) => { c.beginPath(); pts.forEach(([x, y, r]) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }); c.fill(); };
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const burst = (c, n, r0, r1, rot = 0, wob = 0) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i / (n * 2) * TAU, r = i % 2 ? r0 : r1 * (1 - wob * ((i * 7) % 5) / 5); c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.closePath(); c.fill(); };
const heart = (c, x, y, s) => { c.beginPath(); c.moveTo(x, y + s * 0.95); c.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.85, y - s * 1.25, x, y - s * 0.4); c.bezierCurveTo(x + s * 0.85, y - s * 1.25, x + s * 1.6, y - s * 0.1, x, y + s * 0.95); c.fill(); };
const grey = v => `rgb(${v},${v},${v})`;
const hex = (c, r) => poly(c, Array.from({ length: 6 }, (_, i) => [64 + Math.cos(i / 6 * TAU) * r, 64 + Math.sin(i / 6 * TAU) * r]));

const DRAW = {
  dot: c => blob(c, [[64, 64, 54]]),
  soft: c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, S, S); },
  ring: c => { c.lineWidth = 7; c.beginPath(); c.arc(64, 64, 55, 0, TAU); c.stroke(); },
  hoop: c => { c.lineWidth = 17; c.beginPath(); c.arc(64, 64, 50, 0, TAU); c.stroke(); },
  streak: c => { poly(c, [[2, 64], [70, 52], [118, 58], [126, 64], [118, 70], [70, 76]]); c.fill(); },
  spark: c => { poly(c, [[64, 2], [71, 57], [126, 64], [71, 71], [64, 126], [57, 71], [2, 64], [57, 57]]); c.fill(); },
  pow: c => { c.fillStyle = grey(190); burst(c, 11, 34, 63, 0.1, 0.3); c.fillStyle = '#fff'; burst(c, 11, 24, 47, 0.1, 0.3); },
  flash: c => { burst(c, 4, 13, 63, 0.38, 0.35); blob(c, [[64, 64, 22]]); },
  puff: c => { c.fillStyle = grey(196); blob(c, [[44, 74, 34], [80, 78, 32], [62, 48, 36], [96, 58, 22], [28, 54, 20]]); c.fillStyle = '#fff'; blob(c, [[42, 62, 28], [76, 64, 27], [60, 42, 29], [92, 50, 16]]); },
  puff2: c => { c.fillStyle = grey(190); blob(c, [[56, 78, 36], [86, 64, 28], [40, 50, 30], [72, 40, 28]]); c.fillStyle = '#fff'; blob(c, [[52, 66, 28], [80, 56, 21], [42, 44, 23], [70, 36, 21]]); },
  dust: c => { c.fillStyle = grey(210); blob(c, [[24, 96, 22], [52, 90, 27], [84, 92, 24], [108, 100, 16]]); c.fillStyle = '#fff'; blob(c, [[24, 90, 16], [52, 82, 20], [84, 86, 17]]); },
  shard: c => { c.fillStyle = '#fff'; poly(c, [[64, 6], [98, 58], [64, 122], [30, 58]]); c.fill(); c.fillStyle = grey(180); poly(c, [[64, 6], [98, 58], [64, 66]]); c.fill(); c.fillStyle = grey(140); poly(c, [[98, 58], [64, 122], [64, 66]]); c.fill(); },
  coin: c => { c.fillStyle = grey(176); blob(c, [[66, 68, 54]]); c.fillStyle = '#fff'; blob(c, [[62, 62, 53]]); c.fillStyle = grey(200); blob(c, [[62, 62, 40]]); c.fillStyle = '#fff'; c.fillRect(56, 36, 12, 52); c.fillRect(44, 42, 36, 9); c.fillRect(44, 73, 36, 9); },
  heart: c => { c.fillStyle = grey(205); heart(c, 66, 70, 46); c.fillStyle = '#fff'; heart(c, 62, 64, 42); },
  plus: c => { c.beginPath(); c.roundRect(47, 10, 34, 108, 8); c.roundRect(10, 47, 108, 34, 8); c.fill(); },
  drop: c => { c.beginPath(); c.moveTo(64, 6); c.bezierCurveTo(84, 44, 106, 62, 106, 82); c.arc(64, 82, 42, 0, Math.PI); c.bezierCurveTo(22, 62, 44, 44, 64, 6); c.fill(); c.fillStyle = grey(200); blob(c, [[76, 88, 16]]); },
  sheet: c => { c.beginPath(); c.roundRect(24, 10, 80, 108, 6); c.fill(); c.fillStyle = grey(130); for (let i = 0; i < 5; i++) c.fillRect(36, 28 + i * 16, i === 4 ? 30 : 56, 7); },
  ink: c => { blob(c, [[62, 64, 40], [96, 48, 14], [30, 88, 13], [102, 88, 9], [28, 36, 10], [70, 112, 8], [84, 22, 8]]); burst(c, 13, 34, 58, 0.2, 0.5); },
  hex: c => { c.lineWidth = 9; hex(c, 56); c.stroke(); },
  hexa: c => { hex(c, 58); c.fill(); },
  tri: c => { poly(c, [[64, 14], [120, 112], [8, 112]]); c.fill(); },
  chev: c => { poly(c, [[14, 30], [64, 78], [114, 30], [114, 62], [64, 110], [14, 62]]); c.fill(); },
  zig: c => { poly(c, [[74, 2], [28, 70], [58, 70], [44, 126], [102, 50], [70, 50], [92, 2]]); c.fill(); },
  crack: c => { c.lineWidth = 7; c.lineJoin = 'round'; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(a) * 24, 64 + Math.sin(a) * 24); c.lineTo(64 + Math.cos(a + 0.28) * 42, 64 + Math.sin(a + 0.28) * 42); c.lineTo(64 + Math.cos(a - 0.05) * 61, 64 + Math.sin(a - 0.05) * 61); c.stroke(); } },
  bubble: c => { c.beginPath(); c.roundRect(8, 16, 112, 78, 20); c.fill(); poly(c, [[34, 88], [62, 90], [34, 120]]); c.fill(); c.fillStyle = grey(70); blob(c, [[38, 55, 9], [64, 55, 9], [90, 55, 9]]); },
  bell: c => { c.fillStyle = grey(190); blob(c, [[66, 68, 56]]); c.fillStyle = '#fff'; blob(c, [[62, 62, 54]]); c.fillStyle = grey(60); c.font = "900 78px 'Schibsted Grotesk', Arial, sans-serif"; c.textAlign = 'center'; c.fillText('1', 62, 90); },
  bit: c => { c.fillRect(26, 26, 76, 76); },
  arrow: c => { poly(c, [[24, 8], [24, 104], [48, 82], [64, 120], [82, 112], [66, 76], [98, 74]]); c.fill(); },
  leaf: c => { c.beginPath(); c.moveTo(12, 112); c.bezierCurveTo(10, 40, 60, 10, 118, 12); c.bezierCurveTo(118, 70, 84, 118, 12, 112); c.fill(); c.strokeStyle = grey(170); c.lineWidth = 6; c.beginPath(); c.moveTo(14, 110); c.lineTo(92, 38); c.stroke(); },
  bub: c => { c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 52, 0, TAU); c.stroke(); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill(); c.fillStyle = '#fff'; blob(c, [[44, 44, 12]]); },
  flame: c => { c.fillStyle = grey(200); c.beginPath(); c.moveTo(64, 4); c.bezierCurveTo(70, 40, 112, 58, 106, 92); c.bezierCurveTo(100, 126, 28, 126, 22, 92); c.bezierCurveTo(18, 70, 42, 62, 44, 34); c.bezierCurveTo(54, 40, 60, 24, 64, 4); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(66, 48); c.bezierCurveTo(70, 70, 92, 78, 86, 98); c.bezierCurveTo(80, 118, 46, 118, 42, 98); c.bezierCurveTo(40, 82, 60, 76, 66, 48); c.fill(); },
  star: c => { burst(c, 5, 26, 60, -Math.PI / 2); },
  swirl: c => { c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 2, r = 6 + i * 0.82; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.stroke(); },
  flip: c => { poly(c, [[6, 44], [40, 14], [40, 32], [104, 32], [104, 56], [40, 56], [40, 74]]); c.fill(); poly(c, [[122, 86], [88, 56], [88, 74], [24, 74], [24, 98], [88, 98], [88, 116]]); c.fill(); },
  lock: c => { c.lineWidth = 14; c.beginPath(); c.arc(64, 48, 26, Math.PI, TAU); c.lineTo(90, 66); c.moveTo(38, 48); c.lineTo(38, 66); c.stroke(); c.beginPath(); c.roundRect(20, 58, 88, 60, 10); c.fill(); c.fillStyle = grey(70); blob(c, [[64, 82, 10]]); c.fillRect(59, 84, 10, 20); },
  ice: c => { c.fillStyle = '#fff'; poly(c, [[50, 2], [92, 34], [104, 96], [64, 126], [22, 100], [18, 40]]); c.fill(); c.fillStyle = grey(196); poly(c, [[50, 2], [92, 34], [66, 60]]); c.fill(); c.fillStyle = grey(170); poly(c, [[92, 34], [104, 96], [64, 126], [66, 60]]); c.fill(); },
  tick: c => { c.lineWidth = 22; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(18, 68); c.lineTo(50, 100); c.lineTo(110, 28); c.stroke(); },
  cross: c => { c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(24, 24); c.lineTo(104, 104); c.moveTo(104, 24); c.lineTo(24, 104); c.stroke(); },
  bag: c => { c.fillStyle = grey(196); c.beginPath(); c.moveTo(46, 32); c.bezierCurveTo(0, 60, 0, 124, 64, 124); c.bezierCurveTo(128, 124, 128, 60, 82, 32); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(46, 34); c.bezierCurveTo(6, 62, 8, 114, 58, 116); c.bezierCurveTo(108, 114, 112, 62, 80, 34); c.closePath(); c.fill(); poly(c, [[36, 6], [92, 6], [80, 32], [48, 32]]); c.fill(); c.fillStyle = grey(120); c.fillRect(42, 28, 44, 8); c.fillRect(56, 56, 11, 44); c.fillRect(46, 62, 32, 8); c.fillRect(46, 86, 32, 8); },
  vial: c => { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.roundRect(44, 22, 40, 100, 20); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(48, 62, 32, 56, 16); c.fill(); c.fillStyle = grey(140); c.fillRect(38, 6, 52, 18); },
  post: c => { c.beginPath(); c.roundRect(14, 10, 100, 108, 16); c.fill(); c.fillStyle = grey(60); heart(c, 64, 54, 26); c.fillRect(30, 92, 68, 8); },
  tape: c => { c.fillRect(0, 44, 128, 40); c.fillStyle = grey(170); for (let i = -1; i < 5; i++) { poly(c, [[i * 32, 84], [i * 32 + 16, 84], [i * 32 + 32, 44], [i * 32 + 16, 44]]); c.fill(); } },
  bot: c => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(34, 8, 60, 44, 12); c.fill(); c.beginPath(); c.roundRect(26, 56, 76, 46, 10); c.fill(); c.fillRect(38, 102, 18, 22); c.fillRect(72, 102, 18, 22); c.fillRect(8, 60, 14, 38); c.fillRect(106, 60, 14, 38); c.fillStyle = grey(50); c.fillRect(44, 24, 40, 12); },
  eye: c => { c.beginPath(); c.moveTo(4, 64); c.quadraticCurveTo(64, 0, 124, 64); c.quadraticCurveTo(64, 128, 4, 64); c.fill(); c.fillStyle = grey(40); blob(c, [[64, 64, 26]]); c.fillStyle = '#fff'; blob(c, [[72, 56, 8]]); },
  note: c => { c.fillRect(56, 18, 12, 78); poly(c, [[56, 18], [104, 6], [104, 32], [56, 44]]); c.fill(); blob(c, [[44, 98, 24]]); },
  drip: c => { poly(c, [[64, 0], [78, 64], [64, 128], [50, 64]]); c.fill(); },
  smile: c => { blob(c, [[64, 64, 58]]); c.fillStyle = grey(50); blob(c, [[44, 50, 9], [84, 50, 9]]); c.lineWidth = 9; c.strokeStyle = grey(50); c.lineCap = 'round'; c.beginPath(); c.arc(64, 66, 32, 0.3, Math.PI - 0.3); c.stroke(); },
  clock: c => { c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(64, 64, 52, 0, TAU); c.moveTo(64, 32); c.lineTo(64, 66); c.lineTo(88, 78); c.stroke(); },
  bolt: c => { poly(c, [[0, 64], [30, 50], [26, 60], [64, 46], [58, 58], [128, 64], [58, 70], [64, 82], [26, 68], [30, 78]]); c.fill(); },
};
export const SHAPES = Object.fromEntries(Object.keys(DRAW).map((k, i) => [k, i]));

/** Draw the sheet: 8 by 8 cells. */
export function sheet() {
  const cv = document.createElement('canvas'); cv.width = cv.height = S * 8; const c = cv.getContext('2d');
  Object.values(DRAW).forEach((draw, i) => { c.save(); c.translate((i % 8) * S, Math.floor(i / 8) * S); c.beginPath(); c.rect(0, 0, S, S); c.clip(); c.translate(3, 3); c.scale((S - 6) / S, (S - 6) / S); c.fillStyle = c.strokeStyle = '#fff'; draw(c); c.restore(); });
  return texture(cv);
}
