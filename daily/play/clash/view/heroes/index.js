// The cast. Models are built the first time somebody needs them and then shared.
import { HEROES, TEAMS } from '../../data.js';
import { model, paint } from './common.js';
import overtime from './overtime.js';
import fork from './fork.js';
import lace from './lace.js';
import docket from './docket.js';
import divi from './divi.js';
import helia from './helia.js';
import placebo from './placebo.js';
import clickbait from './clickbait.js';
import { Puppet } from '../puppet.js';
import { col } from '../gl.js';

const DEFS = { overtime, fork, lace, docket, divi, helia, placebo, clickbait };

export class Cast {
  constructor(faces) { this.faces = faces; this.models = new Map(); }
  model(key) {
    let m = this.models.get(key);
    if (!m) { m = model(DEFS[key]); this.models.set(key, m); }
    return m;
  }
  /** A new puppet, painted for its side and skin. `side` is { color, deep }. */
  puppet(key, side = TEAMS[0], skin = 0) {
    const m = this.model(key), p = new Puppet(m, this.faces);
    p.heroKey = key;
    this.paint(p, side, skin);
    return p;
  }
  paint(p, side, skin = 0) {
    paint(p.view.pal, HEROES[p.heroKey], side, p.def.skins[skin % p.def.skins.length]);
    p.view.u.uInk.value.copy(col(p.def.ink)); p.view.u.uFaceGlow.value = p.def.faceGlow;
  }
  dispose() { for (const m of this.models.values()) m.geometry.dispose(); this.models.clear(); this.faces.dispose(); }
}
