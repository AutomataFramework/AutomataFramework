// SHA-256 (FIPS 180-4). Development servers on a LAN can lack Web Crypto.
// Pad only the final blocks so checking a large model costs constant extra space.
const constants = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
])
const words = new Int32Array(64)
const hex = (value: number) => (value >>> 0).toString(16).padStart(8, '0')
const rotate = (word: number, count: number) => (word >>> count) | (word << (32 - count))

/**
 * Computes the digest of an asset's contents.
 * @param bytes - Asset bytes to hash.
 */
export function assetDigest(bytes: Uint8Array) {
  let s0 = 0x6a09e667 | 0
  let s1 = 0xbb67ae85 | 0
  let s2 = 0x3c6ef372 | 0
  let s3 = 0xa54ff53a | 0
  let s4 = 0x510e527f | 0
  let s5 = 0x9b05688c | 0
  let s6 = 0x1f83d9ab | 0
  let s7 = 0x5be0cd19 | 0
  const length = bytes.length
  const end = Math.ceil((length + 9) / 64) * 64
  for (let offset = 0; offset < end; offset += 64) {
    if (offset + 64 <= length) {
      for (let i = 0; i < 16; i++) {
        const at = offset + 4 * i
        words[i] = (bytes[at]! << 24) | (bytes[at + 1]! << 16) | (bytes[at + 2]! << 8) | bytes[at + 3]!
      }
    } else {
      words.fill(0, 0, 16)
      for (let i = 0; i < 64 && offset + i <= length; i++)
        words[i >> 2]! |= (offset + i === length ? 128 : bytes[offset + i]!) << (24 - 8 * (i % 4))
      if (offset + 64 === end) {
        words[14] = Math.floor(length / 0x20000000)
        words[15] = length << 3
      }
    }
    for (let index = 16; index < 64; index++) {
      const first = words[index - 15]!
      const last = words[index - 2]!
      const low = rotate(first, 7) ^ rotate(first, 18) ^ (first >>> 3)
      const high = rotate(last, 17) ^ rotate(last, 19) ^ (last >>> 10)
      words[index] = words[index - 16]! + low + words[index - 7]! + high
    }
    let a = s0,
      b = s1,
      c = s2,
      d = s3,
      e = s4,
      f = s5,
      g = s6,
      h = s7
    for (let index = 0; index < 64; index++) {
      const choose = (e & f) ^ (~e & g)
      const majority = (a & b) ^ (a & c) ^ (b & c)
      const first = h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + choose + constants[index]! + words[index]!
      const second = (rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + majority
      h = g
      g = f
      f = e
      e = (d + first) | 0
      d = c
      c = b
      b = a
      a = (first + second) | 0
    }
    s0 = (s0 + a) | 0
    s1 = (s1 + b) | 0
    s2 = (s2 + c) | 0
    s3 = (s3 + d) | 0
    s4 = (s4 + e) | 0
    s5 = (s5 + f) | 0
    s6 = (s6 + g) | 0
    s7 = (s7 + h) | 0
  }
  return hex(s0) + hex(s1) + hex(s2) + hex(s3) + hex(s4) + hex(s5) + hex(s6) + hex(s7)
}
