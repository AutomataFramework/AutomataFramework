import { assetDigest } from '@automataframework/core'

/**
 * Returns the hexadecimal SHA-256 digest of a bake input.
 * @param data - Bytes or text to hash.
 */
export const bakeDigest = (data: Uint8Array | string) =>
  assetDigest(typeof data === 'string' ? new TextEncoder().encode(data) : data)

/**
 * Hashes the bytes covered by a typed array or data view.
 * @param values - View into a bake input buffer.
 */
export function digestValues(values: ArrayBufferView): string {
  return bakeDigest(new Uint8Array(values.buffer, values.byteOffset, values.byteLength))
}
