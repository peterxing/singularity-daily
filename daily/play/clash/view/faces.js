// Every hero's expressions, drawn once onto one sheet: a row per hero, a column per mood.
// Columns: 0 calm, 1 fierce, 2 hurt, 3 happy, 4 blink, 5 dizzy, 6 smitten or idle play, 7 focused.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from './vendor/three.min.js';

const TAU = Math.PI * 2;

function pen(c) {
  const p = {
    fill(s) { c.fillStyle = s; return p; }, line(s, w) { c.strokeStyle = s; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; return p; },
    oval(x, y, rx, ry = rx, a = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); return p; },
    ring(x, y, rx, ry = rx) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.stroke(); return p; },
    arc(x, y, rx, ry, a0, a1) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, a0, a1); c.stroke(); return p; },
    path(...pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); return p; },
    poly(...pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); return p; },
    rect(x, y, w, h, r = 0) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); return p; },
    heart(x, y, s, sy = s) { c.beginPath(); c.moveTo(x, y + sy * 0.9); c.bezierCurveTo(x - s * 1.5, y - sy * 0.1, x - s * 0.8, y - sy * 1.2, x, y - sy * 0.35); c.bezierCurveTo(x + s * 0.8, y - sy * 1.2, x + s * 1.5, y - sy * 0.1, x, y + sy * 0.9); c.fill(); return p; },
    spiral(x, y, r, sy = 1) { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 2.2, k = r * i / 40; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k * sy); } c.stroke(); return p; },
    cross(x, y, r, ry = r) { return p.path([x - r, y - ry], [x + r, y + ry]).path([x + r, y - ry], [x - r, y + ry]); },
    glow(s, b) { c.shadowColor = s; c.shadowBlur = b; return p; },
  };
  return p;
}

// Each painter fills a 128 x 128 square, y down.
const FACES = [
  (p, m) => { // Overtime: one cyan slit
    p.glow('#19c9ff', 9).fill('#7df0ff').line('#7df0ff', 13);
    if (m === 0) p.rect(18, 52, 92, 21, 9); else if (m === 1) p.poly([14, 42], [64, 60], [114, 42], [110, 66], [64, 78], [18, 66]);
    else if (m === 2) p.path([22, 66], [42, 54], [58, 70], [74, 54], [90, 70], [106, 56]); else if (m === 3) p.arc(40, 72, 19, 17, Math.PI, TAU).arc(88, 72, 19, 17, Math.PI, TAU);
    else if (m === 4) p.rect(22, 60, 84, 6, 3); else if (m === 5) p.line('#7df0ff', 10).cross(40, 62, 13).cross(88, 62, 13); else if (m === 6) p.heart(40, 62, 14).heart(88, 62, 14); else p.rect(26, 54, 76, 17, 7).fill('#ffffff').rect(40, 58, 48, 8, 4);
  },
  (p, m) => { // Fork: a text cursor
    p.glow('#35e0ff', 8).fill('#eaffff').line('#eaffff', 11);
    if (m === 0) p.rect(57, 30, 15, 66, 3); else if (m === 1) p.path([30, 40], [58, 63], [30, 86]).rect(74, 34, 14, 58, 3); else if (m === 2) p.cross(40, 58, 13).cross(88, 58, 13).path([46, 92], [82, 92]);
    else if (m === 3) p.path([26, 64], [40, 46], [54, 64]).path([74, 64], [88, 46], [102, 64]).path([52, 88], [76, 88]); else if (m === 4) p.rect(57, 88, 15, 7, 2);
    else if (m === 5) p.arc(64, 48, 20, 18, Math.PI, TAU + 0.9).path([68, 70], [64, 78]).oval(64, 95, 7); else if (m === 6) p.path([42, 38], [22, 63], [42, 88]).path([86, 38], [106, 63], [86, 88]).path([73, 32], [55, 94]); else p.oval(34, 64, 9).oval(64, 64, 9).oval(94, 64, 9);
  },
  (p, m) => { // Lace: a person, all eyes
    const eye = (x, s, o = 1) => { p.fill('#fffaf6').oval(x, 66, 17, 17 * o); p.fill('#7b2fd0').oval(x + 2, 67, 11.5, 14 * o); p.fill('#1b0d2b').oval(x + 2.5, 68, 6.5, 9 * o); p.fill('#ffffff').oval(x + 6, 61, 4.2, 4.8 * o); p.line('#2a1530', 5).arc(x, 66, 18, 18 * o, Math.PI * 1.08, Math.PI * 1.95); };
    const lid = (y, up) => { p.line('#2a1530', 6); for (const x of [36, 92]) p.arc(x, y, 16, 10, up ? Math.PI : 0.12, up ? TAU : Math.PI - 0.12); };
    if (m === 0) { eye(36, 1); eye(92, 1); p.line('#4a2a4a', 4.5).path([22, 40], [48, 39]).path([80, 39], [106, 40]).line('#8c3b46', 4).arc(64, 96, 9, 5, 0.2, Math.PI - 0.2); }
    else if (m === 1) { eye(36, 1, 0.72); eye(92, 1, 0.72); p.line('#3a1f3a', 6).path([18, 42], [50, 53]).path([78, 53], [110, 42]).line('#8c3b46', 4.5).path([54, 99], [74, 97]); }
    else if (m === 2) { p.line('#2a1530', 6).path([24, 56], [46, 66], [24, 76]).path([104, 56], [82, 66], [104, 76]).fill('#7d2f3c').oval(64, 100, 8, 9); }
    else if (m === 3) { lid(70, true); p.fill('#8c3b46').poly([50, 91], [78, 91], [72, 104], [56, 104]); p.fill('#e88a8a').oval(20, 86, 8, 5).oval(108, 86, 8, 5); }
    else if (m === 4) { lid(66, false); p.line('#8c3b46', 4).arc(64, 96, 9, 5, 0.2, Math.PI - 0.2); }
    else if (m === 5) { p.line('#4a2a6b', 5).spiral(36, 66, 17).spiral(92, 66, 17).line('#8c3b46', 5).path([50, 98], [58, 93], [66, 99], [76, 94]); }
    else if (m === 6) { p.fill('#e0408f').heart(36, 66, 15).heart(92, 66, 15).line('#8c3b46', 4).arc(64, 93, 10, 8, 0.1, Math.PI - 0.1); }
    else { eye(36, 1, 0.85); eye(92, 1, 0.85); p.glow('#d38bff', 10).line('#e9c8ff', 3.5).ring(38, 66, 20).ring(94, 66, 20).glow('transparent', 0).line('#3a1f3a', 5).path([20, 40], [50, 45]).path([78, 45], [108, 40]); }
  },
  (p, m) => { // Docket: a stern little plate with a moustache
    const tash = () => p.fill('#24356e').poly([64, 78], [80, 74], [98, 84], [104, 94], [84, 90], [64, 86], [44, 90], [24, 94], [30, 84], [48, 74]);
    const eyes = (h, dy = 0) => p.fill('#17224a').oval(44, 58 + dy, 8.5, h).oval(84, 58 + dy, 8.5, h).fill('#ffffff').oval(47, 55 + dy, 3, Math.min(3, h * 0.4)).oval(87, 55 + dy, 3, Math.min(3, h * 0.4));
    const brow = (a, b) => p.line('#24356e', 7).path([30, a], [55, b]).path([73, b], [98, a]);
    if (m === 0) { eyes(11.5); brow(41, 41); tash(); } else if (m === 1) { eyes(9, 2); brow(36, 48); tash(); } else if (m === 2) { p.line('#17224a', 6).path([34, 50], [52, 59], [34, 68]).path([94, 50], [76, 59], [94, 68]); brow(44, 36); tash(); p.fill('#7d2f3c').oval(64, 101, 8, 6); }
    else if (m === 3) { p.line('#17224a', 6.5).arc(44, 62, 11, 11, Math.PI, TAU).arc(84, 62, 11, 11, Math.PI, TAU); brow(38, 36); tash(); p.line('#7d2f3c', 5).arc(64, 91, 14, 12, 0.2, Math.PI - 0.2); } else if (m === 4) { p.line('#17224a', 6).path([34, 60], [54, 60]).path([74, 60], [94, 60]); brow(43, 43); tash(); }
    else if (m === 5) { p.line('#17224a', 5).spiral(44, 58, 14).spiral(84, 58, 14); tash(); } else if (m === 6) { p.fill('#e0406a').heart(44, 58, 12).heart(84, 58, 12); brow(40, 38); tash(); } else { eyes(6, 2); brow(44, 46); tash(); }
  },
  (p, m) => { // Divi: big shiny eyes, pink cheeks (the snout sits below)
    const eye = x => p.fill('#14221c').oval(x, 58, 13, 17).fill('#ffffff').oval(x + 4, 50, 5, 6).oval(x - 4, 66, 2.6, 3);
    p.fill('rgba(255,120,140,.55)').oval(12, 86, 11, 7).oval(116, 86, 11, 7);
    if (m === 0) { eye(32); eye(96); } else if (m === 1) { eye(32); eye(96); p.line('#0f4a34', 8).path([14, 34], [48, 46]).path([114, 34], [80, 46]); } else if (m === 2) p.line('#14221c', 7).path([20, 46], [42, 58], [20, 70]).path([108, 46], [86, 58], [108, 70]);
    else if (m === 3) p.line('#14221c', 8).arc(32, 64, 15, 15, Math.PI, TAU).arc(96, 64, 15, 15, Math.PI, TAU); else if (m === 4) p.line('#14221c', 7).arc(32, 58, 14, 6, 0.1, Math.PI - 0.1).arc(96, 58, 14, 6, 0.1, Math.PI - 0.1);
    else if (m === 5) p.line('#14221c', 5).spiral(32, 58, 17).spiral(96, 58, 17); else if (m === 6) p.fill('#ff4f7a').heart(32, 58, 16).heart(96, 58, 16);
    else for (const x of [32, 96]) p.fill('#ffc93c').oval(x, 58, 16).fill('#8a5a00').rect(x - 2.5, 47, 5, 22, 2).rect(x - 7, 49, 14, 4, 2).rect(x - 7, 63, 14, 4, 2);
  },
  (p, m, c) => { // Helia: a mirrored visor with a horizon in it
    const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#ffe9a8'); g.addColorStop(0.36, '#f5b942'); g.addColorStop(0.52, '#c97c16'); g.addColorStop(0.54, '#7a3f0c'); g.addColorStop(1, '#4a2208');
    p.fill(g).rect(0, 0, 128, 128, 0); p.fill('rgba(255,255,255,.5)').poly([16, 8], [34, 8], [18, 62], [4, 62]).fill('rgba(255,255,255,.28)').poly([42, 8], [48, 8], [32, 62], [26, 62]);
    p.glow('#fff3c4', 7).fill('#fffbe6').line('#fffbe6', 9);
    if (m === 0) p.rect(38, 74, 13, 26, 6).rect(77, 74, 13, 26, 6); else if (m === 1) p.poly([32, 74], [56, 84], [54, 96], [34, 92]).poly([96, 74], [72, 84], [74, 96], [94, 92]); else if (m === 2) p.line('#fffbe6', 7).path([34, 76], [50, 86], [34, 96]).path([94, 76], [78, 86], [94, 96]);
    else if (m === 3) p.arc(44, 94, 12, 12, Math.PI, TAU).arc(84, 94, 12, 12, Math.PI, TAU); else if (m === 4) p.rect(36, 86, 17, 5, 2).rect(75, 86, 17, 5, 2); else if (m === 5) p.line('#fffbe6', 6).cross(44, 86, 10).cross(84, 86, 10); else if (m === 6) p.heart(44, 86, 11).heart(84, 86, 11); else p.oval(44, 86, 11).oval(84, 86, 11);
  },
  (p, m) => { // Placebo: dots for eyes behind the glasses, a bedside smile
    const E = '#3b0f1c', dots = (ry = 9) => p.fill(E).oval(44, 64, 7.5, ry).oval(84, 64, 7.5, ry).fill('#ffffff').oval(46.5, 60.5, 2.8).oval(86.5, 60.5, 2.8), brow = (a, b) => p.line(E, 5).path([32, a], [54, b]).path([74, b], [96, a]);
    p.fill('rgba(255,255,255,.34)').oval(44, 64, 17).oval(84, 64, 17);
    if (m === 0) { dots(); brow(36, 34); p.line(E, 5).arc(64, 96, 13, 9, 0.15, Math.PI - 0.15); } else if (m === 1) { dots(7); brow(32, 43); p.line(E, 5.5).path([52, 104], [76, 100]); } else if (m === 2) { p.line(E, 6).path([35, 56], [52, 64], [35, 72]).path([93, 56], [76, 64], [93, 72]); brow(38, 30); p.fill('#7a2036').oval(64, 104, 9, 9); }
    else if (m === 3) { p.line(E, 6).arc(44, 69, 10, 10, Math.PI, TAU).arc(84, 69, 10, 10, Math.PI, TAU); brow(33, 30); p.fill('#7a2036').poly([46, 95], [82, 95], [74, 112], [54, 112]); } else if (m === 4) { p.line(E, 5.5).path([34, 65], [54, 65]).path([74, 65], [94, 65]); brow(37, 35); p.line(E, 5).arc(64, 96, 13, 9, 0.15, Math.PI - 0.15); }
    else if (m === 5) { p.line(E, 4.5).spiral(44, 64, 14).spiral(84, 64, 14).line(E, 5).path([50, 104], [58, 99], [68, 105], [78, 100]); } else if (m === 6) { p.fill('#d81b50').heart(44, 64, 12).heart(84, 64, 12); p.line(E, 5).arc(64, 95, 14, 11, 0.1, Math.PI - 0.1); } else { p.fill('#ffffff').oval(44, 64, 15).oval(84, 64, 15); p.line(E, 5.5).path([54, 102], [74, 102]); brow(38, 38); }
  },
  (p, m, c) => { // Clickbait: whatever gets a reaction. Circles are drawn wide because the screen is tall.
    const g = c.createLinearGradient(0, 0, 0, 128); const back = [['#7a2bd6', '#ff4fd8'], ['#ff2a4d', '#ff8a2a'], ['#25408f', '#6fa8ff'], ['#ff4fd8', '#ffb02e'], ['#7a2bd6', '#ff4fd8'], ['#3a2a5c', '#7a6aa8'], ['#ff2a7a', '#ff9ad0'], ['#0f8f9a', '#6ff0c0']][m];
    g.addColorStop(0, back[0]); g.addColorStop(1, back[1]); p.fill(g).rect(0, 0, 128, 128, 0);
    const F = m === 1 ? '#ff7a3c' : '#ffd23f', K = '#3a1420';
    p.fill('rgba(255,255,255,.9)').rect(10, 6, 30, 5, 2).oval(116, 8, 6, 4).fill('rgba(0,0,0,.25)').oval(64, 66, 58, 38).fill(F).oval(64, 63, 57, 37).fill('rgba(255,255,255,.35)').oval(46, 40, 22, 6, -0.2);
    p.fill('#ffffff').heart(22, 114, 9, 6).fill('rgba(255,255,255,.75)').rect(40, 111, 56, 5, 2).oval(110, 114, 8, 5);
    const eye = (x, ry = 9) => p.fill(K).oval(x, 56, 9, ry).fill('#ffffff').oval(x + 3, 52, 3.5, 2.4);
    if (m === 0) { eye(42, 7); eye(86, 7); p.line(K, 5).path([30, 43], [54, 42]).path([74, 38], [98, 42]).arc(74, 72, 22, 11, 0.1, Math.PI * 0.75); }
    else if (m === 1) { eye(42, 6); eye(86, 6); p.line(K, 7).path([26, 42], [54, 50]).path([102, 42], [74, 50]).fill(K).rect(40, 74, 48, 13, 5).fill('#ffffff').rect(44, 76, 40, 5, 1); }
    else if (m === 2) { p.line(K, 6).path([30, 48], [52, 56], [30, 64]).path([98, 48], [76, 56], [98, 64]).fill(K).oval(64, 82, 17, 10); }
    else if (m === 3) { p.line(K, 6).arc(42, 60, 13, 9, Math.PI, TAU).arc(86, 60, 13, 9, Math.PI, TAU).fill(K).poly([34, 70], [94, 70], [84, 88], [64, 93], [44, 88]).fill('#ff5a7a').oval(64, 88, 15, 5).fill('#7fd8ff').oval(16, 66, 8, 7).oval(112, 66, 8, 7); }
    else if (m === 4) { eye(42, 9); p.line(K, 6).path([74, 56], [98, 56]).arc(64, 70, 24, 12, 0.1, Math.PI - 0.1).fill('#ff5a7a').oval(74, 86, 9, 7); }
    else if (m === 5) { p.line(K, 5).spiral(42, 56, 17, 0.65).spiral(86, 56, 17, 0.65).path([42, 84], [54, 79], [66, 85], [78, 79], [88, 84]); }
    else if (m === 6) { p.fill('#ff1f5a').heart(42, 55, 15, 10).heart(86, 55, 15, 10).line(K, 5).arc(64, 72, 24, 13, 0.1, Math.PI - 0.1); }
    else { p.fill('#ffffff').oval(42, 53, 15, 10).oval(86, 53, 15, 10).fill(K).oval(42, 53, 6, 4).oval(86, 53, 6, 4).oval(64, 82, 15, 12); }
  },
];

/** Draw the sheet. `cell` is the pixel size of one face. */
export function faceSheet(cell = 160) {
  const cv = document.createElement('canvas'); cv.width = cv.height = cell * 8;
  const c = cv.getContext('2d'), p = pen(c), k = cell / 128;
  FACES.forEach((draw, row) => {
    for (let m = 0; m < 8; m++) {
      c.save(); c.setTransform(k, 0, 0, k, m * cell, row * cell); c.beginPath(); c.rect(0, 0, 128, 128); c.clip();
      draw(p, m, c); c.restore();
    }
  });
  const t = new CanvasTexture(cv); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4; t.premultiplyAlpha = true;
  return t;
}
