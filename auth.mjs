// Passwords, sessions and the rules around them.

import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);

const N = 16384;
const R = 8;
const P = 1;
const KEY = 64;

export async function hashPassword(password) {
    const salt = randomBytes(16);
    const key = await scrypt(password, salt, KEY, { N, r: R, p: P });
    return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
    if (!stored) return false;
    const parts = String(stored).split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, n, r, p, saltB64, keyB64] = parts;
    const salt = Buffer.from(saltB64, 'base64');
    const expected = Buffer.from(keyB64, 'base64');
    const key = await scrypt(password, salt, expected.length, {
        N: Number(n),
        r: Number(r),
        p: Number(p),
    });
    return key.length === expected.length && timingSafeEqual(key, expected);
}

// Burn the same work when the account does not exist, so timing does not say
// whether a username is real.
const DUMMY = await hashPassword('coral-placeholder-not-a-password');
export async function burnPasswordCheck(password) {
    await verifyPassword(password, DUMMY);
    return false;
}

export const newToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

export const tokenHash = (token) => createHash('sha256').update(token).digest('hex');

export function passwordProblems(password) {
    const value = String(password || '');
    const out = [];
    if (value.length < 12) out.push('at least 12 characters');
    if (!/[A-Za-z]/.test(value)) out.push('at least one letter');
    if (!/[0-9]/.test(value)) out.push('at least one number');
    if (/^(.)\1+$/.test(value)) out.push('not one repeated character');
    return out;
}

export function usernameProblems(username) {
    const value = String(username || '').trim();
    if (!/^[A-Za-z0-9._-]{3,32}$/.test(value)) return ['3 to 32 letters, numbers, dot, dash or underscore'];
    return [];
}
