import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveScryptHex, generateRandomSaltHex, verifyScryptPassword } from './scrypt';

test('deriveScryptHex matches Node.js crypto.scryptSync byte-for-byte', async () => {
  const salt = '7f3a9c12e4b801d65f2a89c4e1b073d2';
  const expected = crypto.scryptSync('park0229^^', salt, 64).toString('hex');
  const actual = await deriveScryptHex('park0229^^', salt, 64);
  assert.equal(actual, expected);
  assert.equal(await verifyScryptPassword('park0229^^', salt, expected), true);
  assert.equal(await verifyScryptPassword('wrongpass', salt, expected), false);
});

test('deriveScryptHex matches Node.js crypto.scryptSync for Korean/UTF-8 passwords', async () => {
  const salt = generateRandomSaltHex(16);
  assert.equal(salt.length, 32);
  const expected = crypto.scryptSync('StaffPass12!한글', salt, 64).toString('hex');
  const actual = await deriveScryptHex('StaffPass12!한글', salt, 64);
  assert.equal(actual, expected);
});
