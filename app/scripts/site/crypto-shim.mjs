// Stand-in for node:crypto in the browser preview on the docs site. Only what the app's code calls.

import { Buffer } from 'buffer';

// The browser Buffer has no 'base64url', which the app uses for link tokens.
export const randomBytes = (n) => {
  const out = Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(n)));
  const plain = out.toString.bind(out);
  out.toString = (encoding, ...rest) =>
    encoding === 'base64url' ? plain('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : plain(encoding, ...rest);
  return out;
};

export const timingSafeEqual = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
};

const K = new Uint32Array(64);
{
  let n = 0;
  for (let c = 2; n < 64; c += 1) {
    let prime = true;
    for (let d = 2; d * d <= c; d += 1) if (c % d === 0) { prime = false; break; }
    if (prime) { K[n] = (Math.cbrt(c) % 1) * 2 ** 32; n += 1; }
  }
}
const rotr = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256(bytes) {
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const length = bytes.length;
  const padded = new Uint8Array((((length + 8) >> 6) + 1) << 6);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((length * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (length * 8) >>> 0);
  const w = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = Buffer.alloc(32);
  h.forEach((word, i) => out.writeUInt32BE(word >>> 0, i * 4));
  return out;
}

export function createHash(name) {
  if (name !== 'sha256') throw new Error(`the preview has no ${name}`);
  const parts = [];
  const hash = {
    update(data) { parts.push(Buffer.from(data)); return hash; },
    digest(encoding) { const out = sha256(Buffer.concat(parts)); return encoding ? out.toString(encoding) : out; },
  };
  return hash;
}
