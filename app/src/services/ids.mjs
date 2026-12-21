// Ids and supplier-link tokens.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const newId = (prefix) => `${prefix}_${randomBytes(6).toString('hex')}`;

// 256 bits of randomness, safe to put in a URL.
export const newToken = () => randomBytes(32).toString('base64url');

// Only the hash is stored, so a copy of the storage does not reveal working links.
export const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function sameHash(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
