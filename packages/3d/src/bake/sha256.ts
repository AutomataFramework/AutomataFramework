import { assetDigest } from '@automataframework/core'

/**
 * Returns the hexadecimal SHA-256 digest of a bake input.
 * @param data - Bytes or text to hash.
 */
export const bakeDigest = (data: Uint8Array | string) =>
  assetDigest(typeof data === 'string' ? new TextEncoder().encode(data) : data)
