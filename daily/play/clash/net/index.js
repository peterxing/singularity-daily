// Playing here or online: the only file the view needs. The online half, with PeerJS in it, loads the first time someone uses it.
import { load } from '../load.js';

export { localSession } from './session.js';

const online = async (what, ...args) => {
  let lib;
  try {
    lib = await load('net/online.js');
  } catch {
    throw Object.assign(new Error('offline'), { code: 'offline' });
  }
  return lib[what](...args);
};

/** Open a private room: { name, hero, skin, mode, map, level, odds }. */
export const createRoom = opts => online('createRoom', opts);
/** Join one by its five letters: { name, hero, skin, odds }. */
export const joinRoom = (code, opts) => online('joinRoom', code, opts);
/** Find a public match: { hero, skin, mode, odds, onStatus }. */
export const quickMatch = opts => online('quickMatch', opts);
