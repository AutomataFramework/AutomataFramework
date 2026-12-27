import { zlibSync } from 'fflate'

/** A deterministic zlib stream for baked pictures. */
export function deflate(bytes: Uint8Array) {
  return zlibSync(bytes, { level: 9, mem: 8 })
}
