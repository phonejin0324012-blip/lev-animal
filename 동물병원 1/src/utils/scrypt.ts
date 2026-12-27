/**
 * Pure TypeScript scrypt (RFC 7914) implementation using Web Crypto HMAC-SHA256
 * for PBKDF2, matching Node.js `crypto.scryptSync(password, salt, 64)` defaults
 * (N = 16384, r = 8, p = 1) for client-side fallback when `/api/*` is blocked
 * by iframe cookie policies or static hosting.
 */

const utf8Encoder = new TextEncoder();

function ensureWebCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('브라우저 보안 암호화(Web Crypto)를 사용할 수 없습니다.');
  }
  return subtle;
}

async function pbkdf2HmacSha256(
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  iterations: number,
  keyLenBytes: number,
): Promise<Uint8Array> {
  const subtle = ensureWebCrypto();
  const baseKey = await subtle.importKey(
    'raw',
    passwordBytes as unknown as BufferSource,
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    keyLenBytes * 8,
  );
  return new Uint8Array(bits);
}

function salsa20_8(B: Int32Array, offset: number): void {
  let x0 = B[offset] | 0;
  let x1 = B[offset + 1] | 0;
  let x2 = B[offset + 2] | 0;
  let x3 = B[offset + 3] | 0;
  let x4 = B[offset + 4] | 0;
  let x5 = B[offset + 5] | 0;
  let x6 = B[offset + 6] | 0;
  let x7 = B[offset + 7] | 0;
  let x8 = B[offset + 8] | 0;
  let x9 = B[offset + 9] | 0;
  let x10 = B[offset + 10] | 0;
  let x11 = B[offset + 11] | 0;
  let x12 = B[offset + 12] | 0;
  let x13 = B[offset + 13] | 0;
  let x14 = B[offset + 14] | 0;
  let x15 = B[offset + 15] | 0;

  let z0 = x0;
  let z1 = x1;
  let z2 = x2;
  let z3 = x3;
  let z4 = x4;
  let z5 = x5;
  let z6 = x6;
  let z7 = x7;
  let z8 = x8;
  let z9 = x9;
  let z10 = x10;
  let z11 = x11;
  let z12 = x12;
  let z13 = x13;
  let z14 = x14;
  let z15 = x15;

  for (let i = 0; i < 8; i += 2) {
    let t = (z0 + z12) | 0;
    z4 ^= (t << 7) | (t >>> 25);
    t = (z4 + z0) | 0;
    z8 ^= (t << 9) | (t >>> 23);
    t = (z8 + z4) | 0;
    z12 ^= (t << 13) | (t >>> 19);
    t = (z12 + z8) | 0;
    z0 ^= (t << 18) | (t >>> 14);

    t = (z5 + z1) | 0;
    z9 ^= (t << 7) | (t >>> 25);
    t = (z9 + z5) | 0;
    z13 ^= (t << 9) | (t >>> 23);
    t = (z13 + z9) | 0;
    z1 ^= (t << 13) | (t >>> 19);
    t = (z1 + z13) | 0;
    z5 ^= (t << 18) | (t >>> 14);

    t = (z10 + z6) | 0;
    z14 ^= (t << 7) | (t >>> 25);
    t = (z14 + z10) | 0;
    z2 ^= (t << 9) | (t >>> 23);
    t = (z2 + z14) | 0;
    z6 ^= (t << 13) | (t >>> 19);
    t = (z6 + z2) | 0;
    z10 ^= (t << 18) | (t >>> 14);

    t = (z15 + z11) | 0;
    z3 ^= (t << 7) | (t >>> 25);
    t = (z3 + z15) | 0;
    z7 ^= (t << 9) | (t >>> 23);
    t = (z7 + z3) | 0;
    z11 ^= (t << 13) | (t >>> 19);
    t = (z11 + z7) | 0;
    z15 ^= (t << 18) | (t >>> 14);

    t = (z0 + z3) | 0;
    z1 ^= (t << 7) | (t >>> 25);
    t = (z1 + z0) | 0;
    z2 ^= (t << 9) | (t >>> 23);
    t = (z2 + z1) | 0;
    z3 ^= (t << 13) | (t >>> 19);
    t = (z3 + z2) | 0;
    z0 ^= (t << 18) | (t >>> 14);

    t = (z5 + z4) | 0;
    z6 ^= (t << 7) | (t >>> 25);
    t = (z6 + z5) | 0;
    z7 ^= (t << 9) | (t >>> 23);
    t = (z7 + z6) | 0;
    z4 ^= (t << 13) | (t >>> 19);
    t = (z4 + z7) | 0;
    z5 ^= (t << 18) | (t >>> 14);

    t = (z10 + z9) | 0;
    z11 ^= (t << 7) | (t >>> 25);
    t = (z11 + z10) | 0;
    z8 ^= (t << 9) | (t >>> 23);
    t = (z8 + z11) | 0;
    z9 ^= (t << 13) | (t >>> 19);
    t = (z9 + z8) | 0;
    z10 ^= (t << 18) | (t >>> 14);

    t = (z15 + z14) | 0;
    z12 ^= (t << 7) | (t >>> 25);
    t = (z12 + z15) | 0;
    z13 ^= (t << 9) | (t >>> 23);
    t = (z13 + z12) | 0;
    z14 ^= (t << 13) | (t >>> 19);
    t = (z14 + z13) | 0;
    z15 ^= (t << 18) | (t >>> 14);
  }

  B[offset] = (x0 + z0) | 0;
  B[offset + 1] = (x1 + z1) | 0;
  B[offset + 2] = (x2 + z2) | 0;
  B[offset + 3] = (x3 + z3) | 0;
  B[offset + 4] = (x4 + z4) | 0;
  B[offset + 5] = (x5 + z5) | 0;
  B[offset + 6] = (x6 + z6) | 0;
  B[offset + 7] = (x7 + z7) | 0;
  B[offset + 8] = (x8 + z8) | 0;
  B[offset + 9] = (x9 + z9) | 0;
  B[offset + 10] = (x10 + z10) | 0;
  B[offset + 11] = (x11 + z11) | 0;
  B[offset + 12] = (x12 + z12) | 0;
  B[offset + 13] = (x13 + z13) | 0;
  B[offset + 14] = (x14 + z14) | 0;
  B[offset + 15] = (x15 + z15) | 0;
}

function blockMix(B: Int32Array, r: number, tmpX: Int32Array, Y: Int32Array): void {
  const words = 32 * r;
  const lastBlockOffset = words - 16;
  for (let i = 0; i < 16; i++) {
    tmpX[i] = B[lastBlockOffset + i];
  }
  for (let i = 0; i < 2 * r; i++) {
    const bOffset = i * 16;
    for (let j = 0; j < 16; j++) {
      tmpX[j] ^= B[bOffset + j];
    }
    salsa20_8(tmpX, 0);
    const yOffset = ((i >>> 1) + (i & 1) * r) * 16;
    for (let j = 0; j < 16; j++) {
      Y[yOffset + j] = tmpX[j];
    }
  }
  B.set(Y);
}

function roMix(B: Int32Array, N: number, r: number): void {
  const words = 32 * r;
  const V = new Int32Array(N * words);
  const tmpX = new Int32Array(16);
  const Y = new Int32Array(words);

  for (let i = 0; i < N; i++) {
    V.set(B, i * words);
    blockMix(B, r, tmpX, Y);
  }

  const mask = N - 1;
  const lastWordOffset = words - 16;
  for (let i = 0; i < N; i++) {
    const j = (B[lastWordOffset] >>> 0) & mask;
    const vOffset = j * words;
    for (let k = 0; k < words; k++) {
      B[k] ^= V[vOffset + k];
    }
    blockMix(B, r, tmpX, Y);
  }
}

export async function deriveScryptHex(
  password: string,
  salt: string,
  dkLen = 64,
  N = 16384,
  r = 8,
  p = 1,
): Promise<string> {
  const pwBytes = utf8Encoder.encode(password);
  const saltBytes = utf8Encoder.encode(salt);
  const blockBytes = 128 * r;
  const BBytes = await pbkdf2HmacSha256(pwBytes, saltBytes, 1, p * blockBytes);

  const BView = new DataView(BBytes.buffer, BBytes.byteOffset, BBytes.byteLength);
  const wordsPerBlock = 32 * r;
  const block = new Int32Array(wordsPerBlock);

  for (let i = 0; i < p; i++) {
    const byteOffset = i * blockBytes;
    for (let w = 0; w < wordsPerBlock; w++) {
      block[w] = BView.getInt32(byteOffset + w * 4, true);
    }
    roMix(block, N, r);
    for (let w = 0; w < wordsPerBlock; w++) {
      BView.setInt32(byteOffset + w * 4, block[w], true);
    }
  }

  const dk = await pbkdf2HmacSha256(pwBytes, BBytes, 1, dkLen);
  let hex = '';
  for (let i = 0; i < dk.length; i++) {
    hex += dk[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyScryptPassword(
  password: string,
  salt: string,
  expectedHexHash: string,
): Promise<boolean> {
  if (!salt || !expectedHexHash || expectedHexHash.length % 2 !== 0) {
    return false;
  }
  const derivedHex = await deriveScryptHex(password, salt, expectedHexHash.length / 2);
  return constantTimeEqualHex(derivedHex, expectedHexHash.toLowerCase());
}

export function generateRandomSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}
