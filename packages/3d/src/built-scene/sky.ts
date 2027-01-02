import { attachment } from '../geometry/attachment.ts'

// A shell read without light has a synthetic open sky. Keep it distinct from a real open courtyard.
export const measuredSky = attachment<Uint8Array, boolean>()
