import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;

// Returns "salt:hash"
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return salt + ':' + hash;
}

export function verifyPassword(password, savedPassword) {
  const parts = savedPassword.split(':');
  const salt = parts[0];
  const savedHash = Buffer.from(parts[1], 'hex');

  const hash = scryptSync(password, salt, KEY_LENGTH);
  return timingSafeEqual(savedHash, hash);
}
