// The drawn icons: 24-unit grid, one line weight, square ends, one accent (class k takes the hero's colour).
import { HEROES } from '../data.js';
import { svg } from './dom.js';

const k = s => `<g class="k">${s}</g>`, p = d => `<path d="${d}"/>`, c = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`, dot = (x, y, s = 2.4) => `<path class="fill" d="M${x - s / 2} ${y - s / 2}h${s}v${s}h${-s}z"/>`;

const POWERS = {
  overtime: {
    s1: p('M2 12h12M9 6l6 6-6 6') + k(p('M20.5 4v16')),
    s2: p('M12 2v10M7 8l5 5 5-5') + k(p('M2 19h4l2-3 4 5 4-5 2 3h4')),
    s3: p('M5 9h14v11H5zM12 9V6M2 13v4M22 13v4') + k(dot(12, 4) + dot(9.2, 14) + dot(14.8, 14)),
    ult: p('M3 14h6v6H3zM15 16h6v5h-6z') + k(p('M6 3v7M18 2v10M12 4v13')),
  },
  fork: {
    s1: p('M3 8h11a5 5 0 0 1 0 10H8M11 14l-4 4 4 4') + k(c(4.5, 8, 2.5)),
    s2: p('M9 9h12v12H9z') + k(p('M4 15V3h12')),
    s3: p('M3 18a9 9 0 1 1 18 0M3 18h3M18 18h3') + k(p('M12 18l4-8')),
    ult: p('M2 5l7 7-7 7M8.5 5l7 7-7 7') + k(p('M15 5l7 7-7 7')),
  },
  lace: {
    s1: p('M4 3l15 7-6 2.6L10.400 19z') + k(p('M15 15l5.500 5.500')),
    s2: p('M8.300 8.200l7.400 7.400') + c(6, 6, 3.2) + c(18, 18, 3.2) + k(p('M17 3.500v7M13.500 7h7')),
    s3: p('M3 8h16M15 4l4 4-4 4') + k(p('M21 16H5M9 12l-4 4 4 4')),
    ult: p('M5 3h14M5 21h14M7 3v4l5 5-5 5v4M17 3v4l-5 5') + k(p('M12 12l5 5v4')),
  },
  docket: {
    s1: p('M10 3h4v6l5 3v4H5v-4l5-3z') + k(p('M4 20.500h16')),
    s2: p('M3 18a9 9 0 0 1 18 0M1.500 18h21') + k(p('M8 18a4 4 0 0 1 8 0M12 6v3')),
    s3: p('M2 9c3 0 3 6 6 6s3-6 6-6') + k(c(18.500, 12, 3.2) + p('M14 9c1 0 1 .5 1.500 1')),
    ult: p('M8 2.500h8l5.500 5.500v8L16 21.500H8L2.500 16V8z') + k(p('M9.500 8.500v7M14.500 8.500v7')),
  },
  divi: {
    s1: p('M9 8L6.500 3h11L15 8M9 8c-4 3-6 7-5 10 1 3.500 15 3.500 16 0 1-3-1-7-5-10zM9 8h6') + k(p('M12 11.500v6')),
    s2: p('M12 20.500L4 12.500a5 5 0 0 1 8-6 5 5 0 0 1 8 6z') + k(p('M12 9.500v6M9 12.500h6')),
    s3: p('M3 21V11l4-5 4 5v10M11 21v-6l5-6 5 6v6') + k(p('M1.500 21h21')),
    ult: p('M2 20h5M2 16h5M9.500 20h5M9.500 16h5M9.500 12h5M17 20h5M17 16h5M17 12h5') + k(p('M17 8h5M19.500 2v3')),
  },
  helia: {
    s1: p('M9 7h6v6H9zM1.500 7.500h5v5h-5zM17.500 7.500h5v5h-5zM6.500 10H9M15 10h2.500') + k(p('M12 16v5.500')),
    s2: p('M12 2c1 4 7 7 7 12.500a7 7 0 0 1-14 0C5 11 7 9.500 8 6.500c1.500 1 2.500 2 3 3.500 1-2 1.500-5 1-8z') + k(p('M12 14v4')),
    s3: p('M12 9L3 4v7l9 5 9-5V4z') + k(p('M12 19v3M7.500 17v3M16.500 17v3')),
    ult: c(12, 7, 4) + p('M2.500 9.500c5 3 14 3 19 0') + k(p('M12 14v8M7.500 15l-2 6.500M16.500 15l2 6.500')),
  },
  placebo: {
    s1: p('M8 2.500h8M10 2.500V9L4.500 18.500l1.500 3h12l1.500-3L14 9V2.500') + k(p('M7.500 15.500h9')),
    s2: p('M12 2.500l8.500 3v6c0 5.500-4 8.500-8.500 10-4.500-1.500-8.500-4.500-8.500-10v-6z') + k(p('M12 8v7M8.500 11.500h7')),
    s3: p('M4 11a8 8 0 0 1 14.500-3.500M19 3v5h-5') + k(p('M20 13A8 8 0 0 1 5.500 16.500M5 21v-5h5')),
    ult: p('M9 2.500h6V9h6.500v6H15v6.500H9V15H2.500V9H9z') + k(p('M9.500 12l2 2 3-4')),
  },
  clickbait: {
    s1: p('M2.500 9.500v5h4l9 5v-15l-9 5zM6 15v5h3') + k(p('M19 8.500v7M22 6v12')),
    s2: p('M1.500 12c5-8 16-8 21 0-5 8-16 8-21 0z') + c(12, 12, 2.6) + k(p('M4 21L20 3')),
    s3: p('M1.500 13h4l2-5 2 8') + p('M15.500 13h7') + k(p('M9.500 16l3-13 3 18 1-8')),
    ult: p('M4 7v5a8 8 0 0 0 16 0V7M9 7v5a3 3 0 0 0 6 0V7') + k(p('M4 3h5v4H4zM15 3h5v4h-5z')),
  },
};

export const GLYPHS = {
  tick: p('M4 12.500l5.500 5.500L20 6'), cross: p('M5 5l14 14M19 5L5 19'), lock: p('M5 11h14v10H5zM8 11V7.500a4 4 0 0 1 8 0V11'), back: p('M20 12H4M10 6l-6 6 6 6'), on: p('M4 12h16M14 6l6 6-6 6'),
  up: p('M12 20V4M6 10l6-6 6 6'), more: p('M6 9l6 6 6-6'), full: p('M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6'), out: p('M13 4h7v7M20 4L10 14M17 14v6H4V7h6'),
  share: p('M12 15V3M7 7.500L12 3l5 4.500M5 12v9h14v-9'), copy: p('M9 9h11v12H9zM5 15V3h11'), down: p('M12 3v12M7 10.500L12 15l5-4.500M4 20h16'), pause: p('M8 5v14M16 5v14'), pad: p('M7 7h10l4 5v6h-3l-3-4H9l-3 4H3v-6zM7 10v3M5.500 11.500h3') + dot(16, 11.500, 1.6),
  keys: p('M2.500 6h19v12h-19zM8 15h8') + dot(7, 10, 1.6) + dot(12, 10, 1.6) + dot(17, 10, 1.6), touch: p('M9 21l-4-6 2-1.500 2 2V4.500a1.500 1.500 0 0 1 3 0V11h5l2 2v8'), crown: p('M3 7l4.500 4L12 4l4.500 7L21 7l-2 12H5z'),
  datacenter: p('M4 3h16v5H4zM4 9.500h16v5H4zM4 16h16v5H4z') + k(dot(16.500, 5.500, 1.8) + dot(16.500, 12, 1.8) + dot(16.500, 18.500, 1.8)), foundry: p('M3 21V9l5 3.500V9l5 3.500V9l5 3.500V3h3v18z') + k(p('M8 17h7')),
  firewall: p('M12 2.500l8.500 3v6c0 5.500-4 8.500-8.500 10-4.500-1.500-8.500-4.500-8.500-10v-6z') + k(p('M12.500 7l-3 5h5l-3 5')), wonder: c(12, 12, 4) + k(p('M1.500 15c3 3 18-1 21-6-3-3-18 1-21 6z')), core: p('M4 21V12a8 8 0 0 1 16 0v9zM2 21h20') + k(p('M12 21v-7')),
  turn: p('M10 14.500V2.500H3v13h5.500M8.500 14.500h13v7h-13z') + k(p('M13.500 4.500a5.500 5.500 0 0 1 5.500 5.500M16.300 7.800l2.700 2.700 2.700-2.700')),
  site: p('M12 21V9M7 21h10') + k(c(12, 6, 3.500)),
};

/** The icon for a hero's power, accented in the hero's colour. */
export function powerIcon(hero, slot, label) {
  const el = svg(POWERS[hero][slot], { cls: 'icon power', label });
  el.style.setProperty('--k', HEROES[hero].color);
  return el;
}
export const glyph = (name, label) => svg(GLYPHS[name], { label });
