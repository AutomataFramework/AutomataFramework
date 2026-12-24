import { bodyRegions3D } from '../texture-atlas/skin.ts'
import { readBody3D } from '../base-figure/model.ts'
import { projectFigure3D, verified, type PreparedFigure3D } from '../base-figure/load.ts'
export type { PreparedFigure3D } from '../base-figure/load.ts'
import type { Base3D } from '../recipe/controls.ts'
import { validateRecipe } from '../recipe-files/validate.ts'
import { madeFrom, type Appearance3D, type AppearanceFile3D } from '../recipe/schema.ts'
import { sculptBody3D } from '../body/body.ts'

import type { Result } from '@automataframework/core'
import { bakeDigest3D, bounds3D, packGlb3D } from '@automataframework/3d/bake'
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
export type AuthoredFigure3D = { bytes: Uint8Array; record: AuthorRecord3D }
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
    const { parts, particles, mask, covered } = outfitLayers3D(body, garment, hair, recipe.outfit, coordinates)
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
    const pieces: Buffer[] = []
    const bufferViews: { buffer: number; byteOffset: number; byteLength: number; byteStride?: number }[] = []
    const accessors: object[] = []
    let byteLength = 0
    function view(array: Uint8Array | Float32Array | Uint32Array, padded = false) {
      const data = padded
        ? Buffer.alloc(array.length * 4)
        : Buffer.from(array.buffer, array.byteOffset, array.byteLength)
      if (padded) array.forEach((value, index) => (data[index * 4] = value))
      pieces.push(data)
      bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: data.length, ...(padded && { byteStride: 4 }) })
      byteLength += data.length
      return bufferViews.length - 1
    }
    function add(array: Uint8Array | Float32Array | Uint32Array, width: number) {
      const componentType = array instanceof Float32Array ? 5126 : array instanceof Uint32Array ? 5125 : 5121
      const type = width === 16 ? 'MAT4' : width === 1 ? 'SCALAR' : 'VEC' + width
      const limits = width === 3 && array instanceof Float32Array ? bounds3D(array) : {}
      return (
        accessors.push({
          bufferView: view(array, width === 1 && componentType === 5121),
          componentType,
          count: array.length / width,
          type,
          ...limits,
        }) - 1
      )
    }
    // Seen and covered skin are two sets of triangles over the same vertices.
    const written = new Map<Float32Array, Record<string, number>>()
    function attributes({ mesh, uv, binding, extras }: (typeof parts)[number]) {
      const known = written.get(mesh.positions)
      if (known) return known
      const tag = extras.automataLayer === 31 ? 5 : 16 + extras.automataLayer
      const result = {
        _REGION: add(
          mesh.positions === body.positions ? regions : new Uint8Array(mesh.positions.length / 3).fill(tag),
          1,
        ),
        POSITION: add(mesh.positions, 3),
        NORMAL: add(mesh.normals, 3),
        TEXCOORD_0: add(new Float32Array(uv), 2),
        JOINTS_0: add(new Uint8Array(mesh.joints), 4),
        WEIGHTS_0: add(new Float32Array(mesh.weights), 4),
        _CLOTH_PARTICLES: add(binding['_CLOTH_PARTICLES'], 4),
        _CLOTH_WEIGHTS: add(binding['_CLOTH_WEIGHTS'], 4),
      }
      written.set(mesh.positions, result)
      return result
    }
    const primitives = parts.map((part) => ({
      attributes: attributes(part),
      indices: add(new Uint32Array(part.mesh.indices), 1),
      material: 0,
      extras: part.extras,
    }))
    const { joints } = body.rig
    const children = (parent: number) => joints.flatMap((joint, i) => (joint.parent === parent ? [i + 1] : []))
    const nodes = joints.map(({ name, position3D, rotation3D, scale3D }, i) => ({
      name,
      translation: Object.values(position3D),
      rotation: [rotation3D.x, rotation3D.y, rotation3D.z, rotation3D.w],
      scale: Object.values(scale3D),
      children: children(i).length ? children(i) : undefined,
    }))
    const inverseBindMatrices = add(new Float32Array(joints.flatMap((joint) => [...joint.inverseBind])), 16)
    const image = view(png)
    pieces.push(Buffer.alloc((4 - (byteLength % 4)) % 4))
    const binary = Buffer.concat(pieces)
    const output = packGlb3D(
      {
        extras: {
          automataRegions: 1,
          automataCovered: covered,
          automataLayerMask: mask,
          automataCloth: particles,
        },
        asset: { version: '2.0', extras: { automataAuthor: record } },
        buffers: [{ byteLength }],
        bufferViews,
        accessors,
        meshes: [{ primitives }],
        nodes: [{ mesh: 0, skin: 0 }, ...nodes],
        skins: [{ joints: joints.map((_, i) => i + 1), inverseBindMatrices }],
        scenes: [{ nodes: [0, ...children(-1)] }],
        scene: 0,
        materials: [{ doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 } }],
        textures: [{ source: 0 }],
        images: [{ bufferView: image, mimeType: 'image/png' }],
      },
      binary,
    )
    return { ok: true, value: { bytes: output, record } }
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
