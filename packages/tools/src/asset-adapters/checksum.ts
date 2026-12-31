import { createHash } from 'node:crypto'

export function md5Checksum(bytes: Uint8Array): string {
  return createHash('md5').update(bytes).digest('hex')
}
