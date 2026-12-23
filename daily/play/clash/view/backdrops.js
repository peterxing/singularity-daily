// What stands behind each map, and which kind of sky goes with it: { meshes, sky: options for Sky }.
import { city } from './city.js';
import { orbit } from './orbit.js';
import { reef } from './reef.js';

const MADE = {
  meridian: () => ({ meshes: city(), sky: { sea: -13 } }),
  rooftop: () => ({ meshes: city({ sea: -40, seed: 11, gap: 30, up: 25, dense: true }), sky: { sea: -40, lift: 0.045 } }),
  orbit, reef,
};
export const backdrop = key => (MADE[key] || MADE.meridian)();
