import { bodyRegions3D } from '../texture-atlas/skin.ts'
import { readBody3D } from '../base-figure/model.ts'
import { preparedFigure, projectFigure3D, verified, type PreparedFigure } from '../base-figure/load.ts'
export type { PreparedFigure } from '../base-figure/load.ts'
import type { Base } from '../recipe/controls.ts'
import { validateRecipe } from '../recipe-files/validate.ts'
import { madeFrom, type Appearance, type AppearanceFile } from '../recipe/schema.ts'
import { sculptBody3D } from '../body/body.ts'

import type { FigureFiles } from '../recipe-files/files.ts'
import type { Result } from '@automataframework/core'
import { bakeDigest, findLayerLeaks, type LayerLeak } from '@automataframework/3d/bake'
import { figureFile } from '../figure-file/write.ts'
import { z } from 'zod'
import { baseSchema3D } from '../recipe/controls.ts'
import { kindFor } from '../recipe-files/palette.ts'
import { shapeFace } from '../body/face.ts'
import { hairColliders } from '../garment-contact/hair.ts'
import { bodyColliders } from '../garment-support/colliders.ts'
import { fitting3D, type Fitting3D } from '../garment-drape/fitting.ts'
import { fitOutfit3D, outfitLayers3D } from '../outfit/outfit.ts'
import { garmentSupports } from '../garment-contact/worn.ts'
import { fitHair3D } from '../hair/hair-build.ts'
import { buildAtlas } from '../texture-atlas/atlas.ts'

const digest = z.string().regex(/^[a-f0-9]{64}$/)
const mark = z.strictObject({
  base: baseSchema3D,
  baseSha256: digest,
  recipeSha256: digest,
  format: z.literal(1),
  vertices: z.int().positive(),
  triangles: z.int().positive(),
})
/** Records how an authored figure was produced. */
export type AuthorRecord = z.infer<typeof mark>
/** Pairs baked figure bytes with authoring metadata and layer diagnostics. */
export type AuthoredFigure = {
  bytes: Uint8Array
  record: AuthorRecord
  readonly layerLeaks: readonly LayerLeak[]
}
// Sculpting changes positions in place. Keep a pristine decode for successive
// control adjustments and hand each sculpt its own arrays.
let decoded: { key: string; model: ReturnType<typeof readBody3D> } | undefined
function shapeBase3D({ template, bytes, baseSha256 }: ReturnType<typeof preparedFigure>, body: Appearance['body']) {
  const key = JSON.stringify([baseSha256, template])
  if (decoded?.key !== key) decoded = { key, model: readBody3D(template, bytes) }
  const shaped = sculptBody3D(template, body, {
    ...decoded.model,
    mesh: { ...decoded.model.mesh, positions: decoded.model.mesh.positions.slice() },
  })
  return { template, shaped, baseSha256 }
}
/**
 * Shapes a base mesh and retains its source digest.
 * @param base - Prepared model with its template.
 * @param body - Body proportions to apply.
 */
export function shapeBody(base: Required<PreparedFigure>, body: Appearance['body']) {
  const { shaped, baseSha256 } = shapeBase3D(preparedFigure(base), body)
  return { ...shaped, baseSha256 }
}
/**
 * Extracts the authoring record embedded in a figure.
 * @param figure - Authored figure or its GLB bytes.
 */
export function authorRecord(figure: AuthoredFigure | Uint8Array): AuthorRecord {
  const bytes = figure instanceof Uint8Array ? figure : figure.bytes
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  if (
    bytes.length < 20 ||
    data.getUint32(0, true) !== 0x46546c67 ||
    data.getUint32(4, true) !== 2 ||
    data.getUint32(8, true) !== bytes.length
  )
    throw Error('Expected an authored figure.')
  const json = new TextDecoder().decode(bytes.subarray(20, 20 + data.getUint32(12, true)))
  return mark.parse(JSON.parse(json).asset.extras.automataAuthor)
}

/**
 * Bakes an appearance recipe into a figure.
 * @param base - Base model or prepared figure.
 * @param appearance - Appearance file to apply.
 * @param files - Project and supplied figure files.
 */
export function authorFigure(
  base: Base | PreparedFigure,
  appearance: AppearanceFile,
  files: FigureFiles,
): Promise<Result<AuthoredFigure>> {
  return bakeFigure3D(new Map(), base, appearance, files)
}

// Repeated CLI and MCP checks read the files again. Reuse only an identical, verified compilation.
let lastFigure: { key: string; value: AuthoredFigure } | undefined
export async function bakeFigure3D(
  fittings: Map<string, Fitting3D>,
  base: Base | PreparedFigure,
  appearance: AppearanceFile,
  files: FigureFiles,
): Promise<Result<AuthoredFigure>> {
  try {
    let palette: readonly string[] | undefined
    const kind = kindFor(files.project, (value) => {
      palette = value
    })
    const checked = await validateRecipe(kind, appearance, appearance.id + '.json', files.project)
    if (!checked.ok) return checked
    const recipe = checked.value
    const id = typeof base === 'string' ? base : base.id
    if (recipe.base !== id) throw Error('The recipe and base do not match.')
    const source = typeof base === 'string' ? await projectFigure3D(files.project, base) : base
    const prepared = await verified(files.supplied, source)
    const fingerprint = JSON.stringify([prepared.baseSha256, prepared.template, recipe, palette])
    if (lastFigure?.key === fingerprint) return { ok: true, value: structuredClone(lastFigure.value) }
    const { template, shaped, baseSha256 } = shapeBase3D(prepared, recipe.body)
    const body = shapeFace(shaped, recipe.face)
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
    const supports = garmentSupports(body, garment.layers, recipe.outfit)
    const hair = fitHair3D(body, recipe.hair, fitting.figure(), true, supports)
    const regions = bodyRegions3D(body, shaped.faceFrame.reference)
    const { coordinates, png, cards } = buildAtlas(body, garment, hair, recipe, palette, regions)
    const layers = outfitLayers3D(body, garment, hair, recipe.outfit, { ...coordinates, cards: cards.uv })
    const { parts } = layers
    const digested = madeFrom(recipe)
    const record: AuthorRecord = {
      base: id,
      baseSha256,
      recipeSha256: bakeDigest(
        JSON.stringify(typeof recipe.colours === 'object' ? { recipe: digested, palette } : digested),
      ),
      format: 1,
      // Seen and covered skin share one set of vertices.
      vertices: [...new Set(parts.map(({ mesh }) => mesh.positions))].reduce((sum, { length }) => sum + length / 3, 0),
      triangles: parts.reduce((total, { mesh }) => total + mesh.indices.length / 3, 0),
    }
    const output = figureFile(body, layers, {
      regions,
      png,
      cards,
      record,
      colliders: bodyColliders(body, fitting.figure().supports),
      hairColliders: hairColliders(body, supports, hair.scalp),
    })
    const value = { bytes: output, record, layerLeaks: findLayerLeaks(output, undefined, { width: 'auto' }) }
    lastFigure = { key: fingerprint, value: structuredClone(value) }
    return { ok: true, value }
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
