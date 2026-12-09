// Which letters a WOFF2 font file really holds, read from its own `cmap` table, with nothing but Node's brotli.
// `make-fonts.mjs` writes each cut's letters file from it, and `tests/fonts.test.ts` checks the files against it.
import { brotliDecompressSync } from 'node:zlib'

/** WOFF2's variable-length number (UIntBase128): seven bits a byte, the high bit saying another byte follows. */
function base128(bytes: Uint8Array, at: { offset: number }): number {
  let value = 0
  for (let index = 0; index < 5; index++) {
    const byte = bytes[at.offset++] ?? 0
    value = value * 128 + (byte & 0x7f)
    if ((byte & 0x80) === 0) return value
  }
  throw new Error('A WOFF2 number runs past five bytes.')
}

/** The font's `cmap` table, out of the one brotli stream that holds every table. */
function cmapOf(woff2: Uint8Array): DataView {
  const view = new DataView(woff2.buffer, woff2.byteOffset, woff2.byteLength)
  if (view.getUint32(0) !== 0x774f4632) throw new Error('Not a WOFF2 file.')
  const tables = view.getUint16(12)
  const compressed = view.getUint32(20)
  const at = { offset: 48 }
  // Each table's place in the stream; `cmap` is the known tag 0, `glyf` 10 and `loca` 11.
  let cmap: { start: number; length: number } | undefined
  let stream = 0
  for (let index = 0; index < tables; index++) {
    const flags = woff2[at.offset++] ?? 0
    const known = flags & 0x3f
    if (known === 0x3f) at.offset += 4
    const length = base128(woff2, at)
    const transform = (flags >> 6) & 3
    const transformed = known === 10 || known === 11 ? transform === 0 : transform !== 0
    const stored = transformed ? base128(woff2, at) : length
    if (known === 0) cmap = { start: stream, length: stored }
    stream += stored
  }
  if (!cmap) throw new Error('The font has no cmap table.')
  const tablesData = brotliDecompressSync(woff2.subarray(at.offset, at.offset + compressed))
  return new DataView(tablesData.buffer, tablesData.byteOffset + cmap.start, cmap.length)
}

/** Every code point a format 12 subtable maps to a glyph. */
function format12(cmap: DataView, start: number, letters: Set<number>): void {
  const groups = cmap.getUint32(start + 12)
  for (let group = 0; group < groups; group++) {
    const at = start + 16 + group * 12
    const [first, last, glyph] = [cmap.getUint32(at), cmap.getUint32(at + 4), cmap.getUint32(at + 8)]
    for (let code = first; code <= last; code++) if (glyph + code - first !== 0) letters.add(code)
  }
}

/** Every code point a format 4 subtable maps to a glyph. */
function format4(cmap: DataView, start: number, letters: Set<number>): void {
  const segments = cmap.getUint16(start + 6) / 2
  const ends = start + 14
  const starts = ends + segments * 2 + 2
  const deltas = starts + segments * 2
  const ranges = deltas + segments * 2
  for (let segment = 0; segment < segments; segment++) {
    const [first, last] = [cmap.getUint16(starts + segment * 2), cmap.getUint16(ends + segment * 2)]
    const delta = cmap.getInt16(deltas + segment * 2)
    const range = cmap.getUint16(ranges + segment * 2)
    for (let code = first; code <= last && code !== 0xffff; code++) {
      // With no range offset the glyph is the code plus the delta; else it is read from the glyph array, 0 staying 0.
      const listed = range === 0 ? code : cmap.getUint16(ranges + segment * 2 + range + (code - first) * 2)
      const glyph = range !== 0 && listed === 0 ? 0 : (listed + delta) & 0xffff
      if (glyph !== 0) letters.add(code)
    }
  }
}

/** A subtable that maps Unicode: the Unicode platform, or Windows' BMP or full-range encoding. */
const isUnicode = (subtable: { platform: number; encoding: number }): boolean =>
  subtable.platform === 0 || (subtable.platform === 3 && (subtable.encoding === 1 || subtable.encoding === 10))

/** The letters a WOFF2 font draws, as code points, from its Unicode subtable (format 12 when there is one, else 4). */
export function fontLetters(woff2: Uint8Array): Set<number> {
  const cmap = cmapOf(woff2)
  const usable = Array.from({ length: cmap.getUint16(2) }, (_, index) => {
    const offset = cmap.getUint32(8 + index * 8)
    return {
      platform: cmap.getUint16(4 + index * 8),
      encoding: cmap.getUint16(6 + index * 8),
      offset,
      format: cmap.getUint16(offset),
    }
  }).filter(isUnicode)
  const chosen = usable.find((subtable) => subtable.format === 12) ?? usable.find((subtable) => subtable.format === 4)
  if (!chosen) throw new Error('The font has no Unicode cmap subtable of format 12 or 4.')
  const letters = new Set<number>()
  if (chosen.format === 12) format12(cmap, chosen.offset, letters)
  else format4(cmap, chosen.offset, letters)
  return letters
}
