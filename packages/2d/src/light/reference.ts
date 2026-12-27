import { clip, type Edge } from './model/projection.ts'
import { stripOf } from './model/strip.ts'

export function radialMap(edges: readonly Edge[], radius: number, shadowMapWidth: number) {
  const pieces = []
  for (const edge of edges)
    for (let face = 0; face < 4; face++) {
      const piece = clip(edge, face, shadowMapWidth / 4)
      if (piece) pieces.push(piece)
    }
  return stripOf(pieces, radius, shadowMapWidth)
}
