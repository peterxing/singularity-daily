// Getting the game's own files, for certain. A visit asks for over a hundred, and now and then one doesn't arrive. Safari never asks twice
// for a module that failed, so a file and everything it imports are fetched first, and asked for again if need be; the import that follows
// finds them all in the browser's cache.
const TRIES = 4, IMPORTS = /(?:^|;)[ \t]*(?:import|export)\b[^'"`;]*?\bfrom\s*['"](\.[^'"]+)['"]|(?:^|;)[ \t]*import\s*['"](\.[^'"]+)['"]/gm;
const files = new Map();                               // each file asked for, and the promise of what it imports
const pause = ms => new Promise(ok => setTimeout(ok, ms));

function get(url) {
  if (!files.has(url)) files.set(url, (async () => {
    for (let i = 1; ; i++) {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(`${url} answered ${r.status}`);
        const text = await r.text();
        return /\.min\.js$/.test(url) ? [] : Array.from(text.matchAll(IMPORTS), m => new URL(m[1] || m[2], url).href);
      } catch (e) {
        if (i === TRIES) {
          files.delete(url);                           // the next time anyone wants it, start again
          throw e;
        }
        await pause(200 * 2 ** i);
      }
    }
  })());
  return files.get(url);
}

/** Have one of the game's files, by its path from this folder, and all it imports, ready in the browser's cache. */
export function have(path) {
  const seen = new Set(), walk = async url => {
    if (seen.has(url)) return;
    seen.add(url);
    await Promise.all((await get(url)).map(walk));
  };
  return walk(new URL(path, import.meta.url).href);
}
/** import() one of the game's files, once it's certain to be there. */
export async function load(path) {
  const { href } = new URL(path, import.meta.url);
  await have(path);
  return import(href).catch(() => pause(500).then(() => import(href)));
}
