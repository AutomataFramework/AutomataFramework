import { bodyRegions3D } from '../skin-paint/skin.ts'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { automataBase3D } from '@automataframework/base-3d'
import type { Base3D } from '../appearance-schema/controls.ts'
import { validateRecipe, type Appearance3D } from '../appearance-schema/schema.ts'
import { sculptBody3D } from '../body-shape/body.ts'

import type { Result } from '@automataframework/core'
import { bounds3D, packGlb3D } from '@automataframework/3d/bake'
import { z } from 'zod'
import { baseSchema3D } from '../appearance-schema/controls.ts'
import { schemaFor } from '../palette/palette.ts'
import { shapeFace3D } from '../face-shape/face.ts'
import { buildOutfit3D, outfitLayers3D } from '../outfit/outfit.ts'
import { buildHair3D } from '../hair-build/hair-build.ts'
import { buildAtlas3D } from '../atlas/atlas.ts'

const hash = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')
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
export type PreparedFigure3D = { id: Base3D; bytes: Uint8Array }

function prepare(id: Base3D) {
  const entry = automataBase3D.find((item) => item.id === id)
  if (!entry) throw new Error('Choose automata-boy or automata-girl.')
  const url = new URL(import.meta.resolve('@automataframework/base-3d/' + entry.asset.path))
  return { url, file: entry.asset.path }
}
function verified(base: Base3D | PreparedFigure3D) {
  const id = typeof base === 'string' ? base : base.id
  const { url, file } = prepare(id)
  const bytes = typeof base === 'string' ? readFileSync(url) : base.bytes
  const baseSha256 = hash(bytes)
  const source = readFileSync(new URL('../SOURCE.md', url), 'utf8')
  if (
    !source.split('\n').some((line) => line.startsWith('| ' + file + ' | ') && line.endsWith(' | ' + baseSha256 + ' |'))
  )
    throw new Error(file + ' does not match the published base figure.')
  return { id, file, bytes, baseSha256 }
}
export function shapeBody3D(base: Base3D | PreparedFigure3D, body: Appearance3D['body']) {
  const { id, file, bytes, baseSha256 } = verified(base)
  return { ...sculptBody3D(id, body, file, bytes), baseSha256 }
}
export function authorRecord3D(figure: AuthoredFigure3D | Uint8Array): AuthorRecord3D {
  const data = Buffer.from(figure instanceof Uint8Array ? figure : figure.bytes)
  if (data.toString('ascii', 0, 4) !== 'glTF' || data.readUInt32LE(4) !== 2 || data.readUInt32LE(8) !== data.length)
    throw Error('Expected an authored figure.')
  return mark.parse(JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))).asset.extras.automataAuthor)
}

export function authorFigure3D(
  base: Base3D | PreparedFigure3D,
  appearance: Appearance3D,
  directory?: string,
): Result<AuthoredFigure3D> {
  try {
    let palette: readonly string[] | undefined
    const schema = schemaFor(directory, (value) => {
      palette = value
    })
    const checked = validateRecipe(schema, appearance, appearance.id + '.json')
    if (!checked.ok) return checked
    const recipe = checked.value
    const id = typeof base === 'string' ? base : base.id
    if (recipe.base !== id) throw Error('The recipe and base do not match.')
    const shaped = shapeBody3D(base, recipe.body)
    const { baseSha256 } = shaped
    const body = shapeFace3D(shaped, recipe.face)
    const garment = buildOutfit3D(body, recipe.outfit)
    const hair = buildHair3D(body, recipe.hair)
    const regions = bodyRegions3D(body, shaped.faceFrame.reference)
    const { coordinates, png } = buildAtlas3D(body, garment, hair, recipe, palette, regions)
    const { parts, particles, mask, covered } = outfitLayers3D(body, garment, hair, recipe.outfit, coordinates)
    const record: AuthorRecord3D = {
      base: id,
      baseSha256,
      recipeSha256: hash(JSON.stringify(typeof recipe.colours === 'object' ? { recipe, palette } : recipe)),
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
          automataCloth: particles.map(({ mesh, vertex, pinned, neighbors }) => {
            const part = mesh === 'hair' ? hair : garment
            return {
              mesh,
              pinned,
              neighbors,
              position: Array.from(part.positions.slice(vertex * 3, vertex * 3 + 3)),
              joints: Array.from(part.joints.slice(vertex * 4, vertex * 4 + 4)),
              weights: Array.from(part.weights.slice(vertex * 4, vertex * 4 + 4)),
            }
          }),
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
