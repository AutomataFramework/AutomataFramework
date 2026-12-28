export type Landmarks = { centre: number; nose: number; eye: number; mouth: number }

export const absolute = (value: number) => (value < 0 ? -value : value)

// The baker classifies reference vertices. Untagged base clouds use the same millimetre boundaries.
export function headRegion(reference: Float32Array, offset: number, { centre, nose, eye, mouth }: Landmarks) {
  const x = absolute(reference[offset]! * 1000 - centre)
  const y = reference[offset + 1]! * 1000 - nose
  if (reference[offset + 2]! < 0.035 || x > 82) return 1
  if (x < 36 && absolute(y - mouth) < 12) return 9
  if (x > 14 && x < 72 && absolute(y - eye) < 16) return 8
  if (x > 14 && absolute(y - eye - 27) < 14) return 10
  return 4
}
