import { bodyRegions3D } from '../texture-atlas/skin.ts'
import { readBody3D } from '../base-figure/model.ts'
import { projectFigure3D, verified, type PreparedFigure3D } from '../base-figure/load.ts'
export type { PreparedFigure3D } from '../base-figure/load.ts'
import type { Base3D } from '../recipe/controls.ts'
import { validateRecipe } from '../recipe-files/validate.ts'
import { madeFrom, type Appearance3D, type AppearanceFile3D } from '../recipe/schema.ts'
import { sculptBody3D } from '../body/body.ts'

import type { Result } from '@automataframework/core'
import { bakeDigest3D, findLayerLeaks3D, type LayerLeak3D } from '@automataframework/3d/bake'
import { figureFile } from '../figure-file/write.ts'
import { z } from 'zod'
import { baseSchema3D } from '../recipe/controls.ts'
import { kindFor } from '../recipe-files/palette.ts'
import { shapeFace3D } from '../body/face.ts'
import { fitting3D, type Fitting3D } from '../garment-drape/fitting.ts'
import { fitOutfit3D, outfitLayers3D } from '../outfit/outfit.ts'
import { fitHair3D } from '../hair/hair-build.ts'
import { buildAtlas3D } from '../texture-atlas/atlas.ts'

const digest = z.string().regex(/^[a-f0-9]{64}$/)
const mark = z.strictObject({
  base: baseSchema3D,
  baseSha256: digest,
  recipeSha256: digest,
  format: z.literal(1),
  vertices: z.int().positive(),
  triangles: z.int().positive(),
})
export type AuthorRecord3D = z.infer<typeof mark>
export type AuthoredFigure3D = {
  bytes: Uint8Array
  record: AuthorRecord3D
  readonly layerLeaks: readonly LayerLeak3D[]
}
function shapeBase3D(base: Base3D | PreparedFigure3D, body: Appearance3D['body']) {
  const { template, bytes, baseSha256 } = verified(base)
  const shaped = sculptBody3D(template, body, readBody3D(template, bytes))
  return { template, shaped, baseSha256 }
}
export function shapeBody3D(base: Base3D | PreparedFigure3D, body: Appearance3D['body']) {
  const { shaped, baseSha256 } = shapeBase3D(base, body)
  return { ...shaped, baseSha256 }
}
export function authorRecord3D(figure: AuthoredFigure3D | Uint8Array): AuthorRecord3D {
  const data = Buffer.from(figure instanceof Uint8Array ? figure : figure.bytes)
  if (data.toString('ascii', 0, 4) !== 'glTF' || data.readUInt32LE(4) !== 2 || data.readUInt32LE(8) !== data.length)
    throw Error('Expected an authored figure.')
  return mark.parse(JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))).asset.extras.automataAuthor)
}

export function authorFigure3D(
  base: Base3D | PreparedFigure3D,
  appearance: AppearanceFile3D,
  directory?: string,
): Result<AuthoredFigure3D> {
  return bakeFigure3D(new Map(), base, appearance, directory)
}

export function bakeFigure3D(
  fittings: Map<string, Fitting3D>,
  base: Base3D | PreparedFigure3D,
  appearance: AppearanceFile3D,
  directory?: string,
): Result<AuthoredFigure3D> {
  try {
    let palette: readonly string[] | undefined
    const kind = kindFor(directory, (value) => {
      palette = value
    })
    const checked = validateRecipe(kind, appearance, appearance.id + '.json', directory)
    if (!checked.ok) return checked
    const recipe = checked.value
    const id = typeof base === 'string' ? base : base.id
    if (recipe.base !== id) throw Error('The recipe and base do not match.')
    const source = typeof base === 'string' && directory ? projectFigure3D(directory, base) : base
    const { template, shaped, baseSha256 } = shapeBase3D(source, recipe.body)
    const body = shapeFace3D(shaped, recipe.face)
    // Different sizes and joint maps on the same model need separate mannequins.
    const key = JSON.stringify([
      baseSha256,
      template.defaultHeightCentimetres,
      template.boneMap,
      recipe.body,
      recipe.face,
      body.landmarks,
      body.rig.joints.map((joint) => joint.name),
    ])
    const fitting = fittings.get(key) ?? fitting3D(body)
    fittings.set(key, fitting)
    const garment = fitOutfit3D(fitting, recipe.outfit)
    const hair = fitHair3D(body, recipe.hair, fitting.figure())
    const regions = bodyRegions3D(body, shaped.faceFrame.reference)
    const { coordinates, png } = buildAtlas3D(body, garment, hair, recipe, palette, regions)
    const layers = outfitLayers3D(body, garment, hair, recipe.outfit, coordinates)
    const { parts } = layers
    const digested = madeFrom(recipe)
    const record: AuthorRecord3D = {
      base: id,
      baseSha256,
      recipeSha256: bakeDigest3D(
        JSON.stringify(typeof recipe.colours === 'object' ? { recipe: digested, palette } : digested),
      ),
      format: 1,
      // Seen and covered skin share one set of vertices.
      vertices: [...new Set(parts.map(({ mesh }) => mesh.positions))].reduce((sum, { length }) => sum + length / 3, 0),
      triangles: parts.reduce((total, { mesh }) => total + mesh.indices.length / 3, 0),
    }
    const output = figureFile(body, layers, { regions, png, record })
    return {
      ok: true,
      value: { bytes: output, record, layerLeaks: findLayerLeaks3D(output, undefined, { width: 48, height: 96 }) },
    }
  } catch (error) {
    return {
      ok: false,
      problems: [
        {
          file: appearance.id + '.json',
          line: 1,
          message: error instanceof Error ? error.message : 'Cannot author this figure.',
          fix: 'Check the recipe and published base.',
        },
      ],
    }
  }
}
