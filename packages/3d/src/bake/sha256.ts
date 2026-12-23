import { createHash } from 'node:crypto'

export const bakeDigest3D = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')
