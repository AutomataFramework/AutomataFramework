import { createHash } from 'node:crypto'

/**
 * Returns the hexadecimal SHA-256 digest of a bake input.
 * @param data - Bytes or text to hash.
 */
export const bakeDigest = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')
