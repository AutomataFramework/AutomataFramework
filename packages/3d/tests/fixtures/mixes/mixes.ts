import { seededRandom } from '@automataframework/core'
import { skies } from '../../../src/atmospheres/files.ts'
import vintage from '../../../src/look-presets/vintage.json' with { type: 'json' }

export const dimensions = {
  lighting: ['plain', 'retro', 'physical'],
  quality: ['low', 'medium', 'high', 'ultra'],
  atmosphere: skies.map(({ id }) => id),
  textures: ['source', 'palette'],
  textureFilter: ['nearest', 'bilinear'],
  edges: [false, true],
  ditherFades: [false, true],
  gridLines: [0, vintage.gridLines],
  filters: ['grade', 'paletteSnap', 'crt'],
} as const

export type Mix = { [Key in keyof typeof dimensions]: (typeof dimensions)[Key][number] }

// Each sky needs all four tiers. Shuffle a full set of values for each smaller
// column across those four slots before checking pairs between columns.
export function mixes(): Mix[] {
  const random = seededRandom(20261227)
  function deal<Value>(values: readonly Value[]) {
    const deck = Array.from(dimensions.quality, (_, index) => values[index % values.length]!)
    return () => deck.splice(Math.floor(random() * deck.length), 1)[0]!
  }
  const rows = dimensions.atmosphere.flatMap((atmosphere) => {
    const lighting = deal(dimensions.lighting)
    const textures = deal(dimensions.textures)
    const textureFilter = deal(dimensions.textureFilter)
    const edges = deal(dimensions.edges)
    const ditherFades = deal(dimensions.ditherFades)
    const gridLines = deal(dimensions.gridLines)
    const filters = deal(dimensions.filters)
    return dimensions.quality.map((quality) => ({
      atmosphere,
      quality,
      lighting: lighting(),
      textures: textures(),
      textureFilter: textureFilter(),
      edges: edges(),
      ditherFades: ditherFades(),
      gridLines: gridLines(),
      filters: filters(),
    }))
  })

  // Complete any pairs missed by the deals without disturbing earlier rows.
  const keys = Object.keys(dimensions) as (keyof Mix)[]
  for (const [index, left] of keys.entries())
    for (const right of keys.slice(index + 1))
      for (const first of dimensions[left])
        for (const second of dimensions[right]) {
          if (rows.some((row) => row[left] === first && row[right] === second)) continue
          const base = rows[Math.floor(random() * rows.length)]!
          rows.push({ ...base, [left]: first, [right]: second })
        }
  return rows
}
