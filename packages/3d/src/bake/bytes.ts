/**
 * Copies byte sequences into one array in the order supplied.
 * @param pieces - Byte ranges to copy, which may be empty or share storage.
 * @returns A new array containing the joined bytes.
 */
export function joinBytes(pieces: readonly Uint8Array[]): Uint8Array {
  const bytes = new Uint8Array(pieces.reduce((length, piece) => length + piece.length, 0))
  let offset = 0
  for (const piece of pieces) {
    bytes.set(piece, offset)
    offset += piece.length
  }
  return bytes
}
