import { type ContentKind, type ResourceUID, kind } from '@automataframework/core'
import { terrain, validBits, type Terrain2D } from './terrain-rules.ts'
import { fileSchema, idShape, list, note, record } from './schema.ts'

const surfaces = ['solid', 'one-way', 'slope-up', 'slope-down'] as const
export const blockSide = 32
const cells = blockSide ** 2

/** Describes tile size, layers and collision data for a map. */
export type Tilemap2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'tilemap2D'
  tileSize: number
  tiles: string
  solid?: Readonly<Record<string, (typeof surfaces)[number]>>
  terrains?: readonly Terrain2D[]
  layers: readonly {
    id: string
    plane?: string
    blocks: Readonly<Record<string, readonly number[]>>
  }[]
}

const block = {
  ...list({ type: 'integer', minimum: 0, ...note({ label: 'Tile', unitless: 'Index in the sheet' }) }),
  minItems: cells,
  maxItems: cells,
}
const layer = record(
  {
    id: idShape,
    plane: { ...idShape, ...note({ label: 'Plane' }) },
    blocks: { type: 'object', additionalProperties: block },
  },
  ['id', 'blocks'],
)

const schema = fileSchema<Tilemap2D>(
  'tilemap2D',
  {
    tiles: { type: 'string', minLength: 1, ...note({ label: 'Tile sheet', control: 'asset', reference: 'image' }) },
    tileSize: { type: 'integer', minimum: 1, ...note({ label: 'Tile size', unit: 'pixel' }) },
    solid: { type: 'object', additionalProperties: { enum: surfaces, ...note({ label: 'Surface' }) } },
    terrains: list(terrain),
    layers: list(layer),
  },
  ['tiles', 'tileSize', 'layers'],
)
  .superRefine(({ terrains = [] }, context) => {
    const used = new Set<string>()
    const names = new Set<string>()
    for (const [index, { id, match, tiles }] of terrains.entries()) {
      const path = ['terrains', index, 'tiles']
      if (names.has(id))
        context.addIssue({
          code: 'custom',
          path: ['terrains', index, 'id'],
          message: 'Give each terrain a different id.',
        })
      names.add(id)
      for (const [tile, bits] of Object.entries(tiles)) {
        if (!/^[1-9]\d*$/.test(tile) || !Number.isSafeInteger(Number(tile)) || used.has(tile))
          context.addIssue({
            code: 'custom',
            path: [...path, tile],
            message: 'Give each terrain its own positive tile numbers.',
          })
        used.add(tile)
        if (!validBits(match, bits))
          context.addIssue({
            code: 'custom',
            path: [...path, tile],
            message: 'Match each corner to both adjoining sides.',
          })
      }
      const count = match === 'sides' ? 16 : 47
      if (new Set(Object.values(tiles)).size !== count)
        context.addIssue({ code: 'custom', path, message: 'Supply all ' + count + ' neighbour cases.' })
    }
  })
  .superRefine(({ layers, solid }, context) => {
    const ids = new Set<string>()
    for (const [index, { id, blocks }] of layers.entries()) {
      if (ids.has(id))
        context.addIssue({ code: 'custom', path: ['layers', index, 'id'], message: 'Give each layer a different id.' })
      ids.add(id)
      for (const key of Object.keys(blocks))
        if (!/^(0|-?[1-9]\d*),(0|-?[1-9]\d*)$/.test(key))
          context.addIssue({
            code: 'custom',
            path: ['layers', index, 'blocks', key],
            message: 'Name a block by column and row, such as 0,2.',
          })
    }
    for (const key of Object.keys(solid ?? {}))
      if (!/^[1-9]\d*$/.test(key))
        context.addIssue({ code: 'custom', path: ['solid', key], message: 'Name a tile by its positive number.' })
  })

/** Validates tilemap content files. */
export const tilemap2D: ContentKind<Tilemap2D> = kind({
  name: 'tilemap2D',
  format: 1,
  path: 'content/{id}.json',
  schema,
})
