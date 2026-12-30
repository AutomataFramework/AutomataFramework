export const tile = 128

// Periodic value noise. Each octave interpolates on a power-of-two integer lattice.
export function cloudNoise() {
  const bytes = new Uint8Array(tile * tile * 4)
  for (let size = 16; size >= 1; size >>= 1) {
    const mask = tile / size - 1
    function hash(x: number, y: number) {
      let bits = Math.imul((x & mask) + ((y & mask) << 8) + size * 65536, 0x9e3779b1)
      bits = Math.imul(bits ^ (bits >>> 16), 0x85ebca6b)
      return (bits ^ (bits >>> 13)) & 255
    }
    for (let y = 0; y < tile; y++)
      for (let x = 0; x < tile; x++) {
        const u = x % size,
          v = y % size,
          column = (x / size) | 0,
          row = (y / size) | 0
        const line = (j: number) => hash(column, j) * (size - u) + hash(column + 1, j) * u
        const offset = 4 * (y * tile + x)
        bytes[offset] = bytes[offset]! + Math.floor((line(row) * (size - v) + line(row + 1) * v) / (size * 31))
      }
  }
  return bytes
}
