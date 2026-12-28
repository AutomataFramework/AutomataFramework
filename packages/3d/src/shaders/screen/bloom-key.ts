import { smoothstep, step } from 'three/tsl'
import type { Scalar, Triple } from '../shared/records.ts'

type Key = readonly number[]
export type BloomKeys = { brightness: Key; warmth: Key }

function threshold(edges: Key, value: Scalar) {
  const low = edges[0]!,
    high = edges[1]!
  // GLSL leaves smoothstep undefined for equal or reversed edges.
  if (low === high) return step(low, value)
  return low < high ? smoothstep(low, high, value) : smoothstep(high, low, value).oneMinus()
}

export const brightest = (colour: Triple) => colour.r.max(colour.g).max(colour.b)

export function bloomKey(colour: Triple, brightness: Key, warmth: Key, peak = brightest(colour)) {
  const bright = threshold(brightness, peak)
  if (warmth[0] === -1 && warmth[1] === -1) return bright
  return bright.mul(threshold(warmth, colour.r.sub(colour.b)))
}
