// What the light is doing in each year, on each map. Every key is a mood; the frames in between are blends of the two nearest.
// zen, mid, low, glow: the sky from top to horizon. fogA, fogB: haze high and low. key: the lamp on the stage. shade: the colour
// shadows lean towards. rim: the light coming from the ring behind. sea: deep water.
import { Color } from './vendor/three.min.js';
import { G, clamp, lerp, smooth } from './gl.js';

const COLOURS = { zen: 'uZen', mid: 'uMid', low: 'uLow', glow: 'uGlow', fogA: 'uFogA', fogB: 'uFogB', key: 'uKeyCol', shade: 'uShade', rim: 'uRim', sea: 'uSea' };
const NUMBERS = { night: 'uNight', stars: 'uStars', cloud: 'uCloud', fog: 'uFogK', amb: 'uAmbient' };

const THEMES = {
  city: [ // a violet dusk, a clear morning, a gold and indigo finale
    [2026.9, { zen: '#1a1345', mid: '#50307f', low: '#b8527f', glow: '#ff9a6a', fogA: '#8f4c84', fogB: '#5b3a7c', key: '#fff1e6', shade: '#8474b4', rim: '#ff9a78', sea: '#22184c', night: 0.9, stars: 0.5, cloud: 0.55, fog: 0.0062, amb: 1 }],
    [2028.6, { zen: '#101a4d', mid: '#2f4596', low: '#7d74bd', glow: '#f2a5a0', fogA: '#6470b4', fogB: '#40508f', key: '#f3f2ff', shade: '#7480b8', rim: '#ffb0a0', sea: '#162455', night: 1, stars: 0.6, cloud: 0.5, fog: 0.006, amb: 0.99 }],
    [2030.4, { zen: '#2c5fae', mid: '#7d9ad2', low: '#f0b7a4', glow: '#ffd9a8', fogA: '#c8a9b8', fogB: '#8c97c2', key: '#fff3e2', shade: '#8790c4', rim: '#ffcba0', sea: '#3a5894', night: 0.45, stars: 0, cloud: 0.6, fog: 0.0058, amb: 1 }],
    [2032.6, { zen: '#2f7cc4', mid: '#74b4dc', low: '#c5dfdf', glow: '#fff0cc', fogA: '#a9cddb', fogB: '#86b3cd', key: '#fffaf0', shade: '#8fa3cc', rim: '#fff0cf', sea: '#2f7ba4', night: 0, stars: 0, cloud: 0.7, fog: 0.0056, amb: 1 }],
    [2035.2, { zen: '#2585b4', mid: '#69bcc6', low: '#cfe3c4', glow: '#fff2bd', fogA: '#a8d3c4', fogB: '#7cb8b2', key: '#fffbea', shade: '#86a8b8', rim: '#fff0b8', sea: '#23848c', night: 0, stars: 0, cloud: 0.65, fog: 0.0056, amb: 1 }],
    [2037.4, { zen: '#3a5aa4', mid: '#a98cb4', low: '#f2b483', glow: '#ffdc94', fogA: '#d3a48f', fogB: '#9a87ab', key: '#fff0d6', shade: '#9585b4', rim: '#ffcf86', sea: '#4a5a90', night: 0.3, stars: 0.1, cloud: 0.6, fog: 0.0056, amb: 1 }],
    [2039.2, { zen: '#1c1c5c', mid: '#5b3c86', low: '#d9783f', glow: '#ffc766', fogA: '#a65f5c', fogB: '#5d3f7c', key: '#ffe9c4', shade: '#7d6db4', rim: '#ffbe5c', sea: '#2a2258', night: 0.75, stars: 0.6, cloud: 0.5, fog: 0.0058, amb: 1 }],
    [2041, { zen: '#0c0a2c', mid: '#2b1d63', low: '#a8562f', glow: '#ffcf6a', fogA: '#70405c', fogB: '#35265f', key: '#ffe6b8', shade: '#6a5ca4', rim: '#ffc25a', sea: '#171040', night: 1, stars: 1, cloud: 0.4, fog: 0.0058, amb: 0.98 }],
  ],
  orbit: [ // above the night side: black sky, a thin bright limb, and more light on the ground every year
    [2026.9, { zen: '#04050d', mid: '#080b1e', low: '#0d1634', glow: '#5aa2ff', fogA: '#131d3e', fogB: '#0b1128', key: '#f4f6ff', shade: '#6d7ab0', rim: '#8fb8ff', sea: '#0a1230', night: 1, stars: 1, cloud: 0, fog: 0.0034, amb: 1 }],
    [2032.6, { zen: '#050816', mid: '#0a1330', low: '#123058', glow: '#9fdcff', fogA: '#1c3364', fogB: '#0e1b3c', key: '#fbfdff', shade: '#7088b8', rim: '#a8e0ff', sea: '#0c1c44', night: 1, stars: 1, cloud: 0, fog: 0.0034, amb: 1 }],
    [2036.5, { zen: '#07071a', mid: '#13133a', low: '#2c2f60', glow: '#ffd9a0', fogA: '#3a3f70', fogB: '#1a1d44', key: '#fff8ea', shade: '#7a80b4', rim: '#ffdca4', sea: '#141a44', night: 1, stars: 1, cloud: 0, fog: 0.0034, amb: 1 }],
    [2041, { zen: '#060515', mid: '#160f38', low: '#4a2838', glow: '#ffc766', fogA: '#4c3150', fogB: '#1e1540', key: '#ffeccb', shade: '#6d62a8', rim: '#ffbf5a', sea: '#130e36', night: 1, stars: 1, cloud: 0, fog: 0.0034, amb: 1 }],
  ],
  reef: [ // the same light, seen from under it
    [2026.9, { zen: '#3b2f78', mid: '#2b2a6e', low: '#1a1f55', glow: '#d58fc0', fogA: '#33307a', fogB: '#171a4a', key: '#f3ecff', shade: '#6f74ba', rim: '#d9a0dc', sea: '#101339', night: 0.95, stars: 0, cloud: 0.4, fog: 0.0072, amb: 1 }],
    [2029.6, { zen: '#2f6cae', mid: '#23539a', low: '#153a78', glow: '#a9d6ff', fogA: '#2d63a4', fogB: '#143766', key: '#f2f8ff', shade: '#6c88c0', rim: '#a8d4ff', sea: '#0d2a58', night: 0.7, stars: 0, cloud: 0.4, fog: 0.007, amb: 1 }],
    [2033, { zen: '#7fdcd8', mid: '#2fa3b4', low: '#176f8c', glow: '#eafff2', fogA: '#3fb0bc', fogB: '#146884', key: '#fdfff6', shade: '#6fa3bc', rim: '#dcfff0', sea: '#0c4c68', night: 0.25, stars: 0, cloud: 0.5, fog: 0.0066, amb: 1 }],
    [2037, { zen: '#e8d79a', mid: '#5aa69a', low: '#22688a', glow: '#fff0b4', fogA: '#74b09c', fogB: '#1f6080', key: '#fff7dc', shade: '#7f9cb4', rim: '#ffe9a4', sea: '#124a66', night: 0.4, stars: 0, cloud: 0.5, fog: 0.0066, amb: 1 }],
    [2041, { zen: '#f0b45a', mid: '#5b4a94', low: '#241f5e', glow: '#ffd986', fogA: '#6d4f8c', fogB: '#201b54', key: '#ffeec6', shade: '#7568ac', rim: '#ffcf70', sea: '#14103e', night: 0.95, stars: 0, cloud: 0.45, fog: 0.007, amb: 1 }],
  ],
};
for (const keys of Object.values(THEMES)) for (const k of keys) for (const c in COLOURS) k[1][c] = new Color(k[1][c]);

/** Set every light and sky uniform for this year. */
export function lightFor(theme, year) {
  const keys = THEMES[theme];
  let i = 0; while (i < keys.length - 2 && year >= keys[i + 1][0]) i++;
  const [y0, a] = keys[i], [y1, b] = keys[i + 1], t = clamp((year - y0) / (y1 - y0), 0, 1);
  for (const c in COLOURS) G[COLOURS[c]].value.lerpColors(a[c], b[c], t);
  for (const n in NUMBERS) G[NUMBERS[n]].value = lerp(a[n], b[n], t);
  G.uYear.value = year;
}

/** How big the ring in the sky is by a given year, in shadow radii as a slope, and how strongly it shines. */
export const ringSize = year => 0.017 + 0.078 * Math.pow(smooth(2026.6, 2041.4, year), 1.25);
export const ringPower = year => 0.45 + 0.55 * smooth(2026.9, 2032, year);
