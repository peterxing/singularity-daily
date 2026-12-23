// The line between two browsers: a WebRTC connection set up through PeerJS's free signalling server. Each has a reliable channel for
// the lobby and an unreliable one for the game itself, where a late packet is worth less than the next one.
import { Peer } from './vendor/peerjs.min.js';

const FULL = 96 * 1024;                                // more than this waiting to be sent, and new snapshots are dropped
const RATES = { fast: 260, slow: 40, bytes: 160 * 1024 };   // what one player may send in a second

export const PREFIX = 'pxclash1-';

/** An error the menus can explain. */
export function fail(code, text = code) {
  const e = new Error(text);
  e.code = code;
  return e;
}

const WHY = { 'peer-unavailable': 'gone', 'browser-incompatible': 'blocked', webrtc: 'blocked', 'unavailable-id': 'taken' };
const reason = e => WHY[e && e.type] || 'offline';

const random = n => {
  const s = 'abcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, x => s[x % s.length]).join('');
};

/** Join the signalling server under this name (or a random one). Rejects with code 'taken' if someone else has it. */
export function openPeer(id = `${PREFIX}p-${random(14)}`, wait = 12000) {
  return new Promise((ok, no) => {
    let peer;
    try {
      peer = new Peer(id, { debug: 0 });
    } catch {
      no(fail('blocked'));
      return;
    }
    const give = code => {
      clearTimeout(timer);
      peer.removeAllListeners();
      peer.on('error', () => {});
      peer.destroy();
      no(fail(code));
    };
    const timer = setTimeout(() => give('offline'), wait);
    peer.once('open', () => {
      clearTimeout(timer);
      peer.removeAllListeners('error');
      peer.on('error', () => {});
      ok(peer);
    });
    peer.on('error', e => give(reason(e)));
  });
}

/** Keep a host's name on the signalling server, so people can still join if its connection drops for a while. */
export function keepOpen(peer) {
  let wait = 1000;
  peer.on('disconnected', () => {
    if (peer.destroyed) return;
    setTimeout(() => {
      if (!peer.destroyed && peer.disconnected) peer.reconnect();
    }, wait);
    wait = Math.min(wait * 2, 20000);
  });
  peer.on('open', () => { wait = 1000; });
}

/** Call a room. Resolves with a Link once both channels are ready. */
export function call(peer, id, wait = 12000) {
  return new Promise((ok, no) => {
    const conn = peer.connect(id, { reliable: true, serialization: 'raw', label: 'clash' }), link = new Link(conn);
    const give = code => {
      stop();
      link.close();
      no(fail(code));
    };
    const missing = e => { if (e.type === 'peer-unavailable' && String(e.message).includes(id)) give('gone'); };
    const timer = setTimeout(() => give('blocked'), wait);   // it's there but no route to it works
    const stop = () => {
      clearTimeout(timer);
      peer.off('error', missing);
    };
    peer.on('error', missing);
    link.ready = () => {
      stop();
      ok(link);
    };
    link.onclose = () => give('gone');
  });
}

export class Link {
  constructor(conn) {
    this.conn = conn;
    this.fast = null;
    this.onmessage = null;                             // (data, reliable)
    this.onclose = null;
    this.ready = null;
    this.closed = false;
    this.meter = { at: 0, fast: 0, slow: 0, bytes: 0, strikes: 0 };
    conn.on('open', () => this.open());
    conn.on('data', d => this.hear(d, true));
    conn.on('close', () => this.end());
    conn.on('error', () => this.end());
    conn.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') this.end(); });
    if (conn.open) this.open();
  }

  open() {
    if (this.fast || this.closed) return;
    try {                                              // PeerJS's own "unreliable" still resends, so make a channel that doesn't
      this.fast = this.conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
    } catch {
      this.end();
      return;
    }
    this.fast.binaryType = 'arraybuffer';
    this.fast.onmessage = e => this.hear(e.data, false);
    const go = () => { if (this.ready) this.ready(); };
    if (this.fast.readyState === 'open') go();
    else this.fast.onopen = go;
  }

  hear(data, reliable) {
    if (this.closed) return;
    const m = this.meter, now = performance.now(), size = typeof data === 'string' ? data.length : data && data.byteLength;
    if (!size || size > 32768) return this.strike();
    if (now - m.at > 1000) {
      m.at = now;
      m.fast = m.slow = m.bytes = 0;
    }
    m.bytes += size;
    if (++m[reliable ? 'slow' : 'fast'] > RATES[reliable ? 'slow' : 'fast'] || m.bytes > RATES.bytes) return this.strike();
    if (this.onmessage) this.onmessage(data, reliable);
  }
  /** Too much or too big: ignored, and a stream of it ends the call. */
  strike() {
    if (++this.meter.strikes > 200) this.close();
  }

  /** Strings go on the reliable channel, bytes on the fast one. */
  send(data, reliable) {
    if (this.closed || !data) return;
    try {
      if (reliable) this.conn.send(data);
      else if (this.fast && this.fast.readyState === 'open' && this.fast.bufferedAmount < FULL) this.fast.send(data);
    } catch {
      this.end();
    }
  }

  end() {
    if (this.closed) return;
    this.closed = true;
    if (this.fast) this.fast.onmessage = this.fast.onopen = null;
    if (this.onclose) this.onclose();
  }
  close() {
    this.onclose = null;
    this.end();
    try {
      this.conn.close();
    } catch {
      // already gone
    }
  }
}
