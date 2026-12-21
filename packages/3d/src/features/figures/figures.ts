import { z } from 'zod'
import type { Rig3D } from '../rig/rig.ts'
import { partOf, type Context, type OpenStage, type Result } from '@automataframework/core'
import type { Geometry3D, GraphicsBackend3D } from '../backend/backend.ts'
import { queueFigure3D } from '../draw/draw.ts'
import { loadFigures3D } from '../figure-read/read.ts'
import { giveFigures3D } from '../figure-read/play.ts'
import { readGlb3D } from '../gltf-meshes/model.ts'
import { readSplats3D } from '../gltf-splats/read.ts'
import { readSkin3D } from '../gltf-skins/read.ts'
import { remapJoints3D } from '../rig/rig.ts'
import { meshSurface3D } from '../mesh-surface/mesh.ts'
import { splatSurface3D } from '../splat-surface/splat.ts'

export const clothGLSL3D = 'texelFetch(offsets,ivec2(int(particles[i]),0),0).xyz*influence[i]'
export const clothWGSL3D = 'textureLoad(offsets,vec2i(i32(particles[i]),0),0).xyz*influence[i]'

const particle = z.object({
  mesh: z.enum(['hair', 'garment', 'soft']),
  pinned: z.boolean(),
  neighbors: z.array(z.int().min(0).max(255)).max(8),
  position: z.array(z.number()).length(3),
  joints: z.array(z.int().min(0)).length(4),
  weights: z.array(z.number().min(0).max(1)).length(4),
})
export type FigureCloth3D = {
  particles: z.infer<typeof particle>[]
  rig: Rig3D
  order: number[]
  attributes: Float32Array
  surface?: { geometry: Geometry3D; attributes: Float32Array; triangles: number[] }
}
const bindings = new WeakMap<Geometry3D, FigureCloth3D>()
export function figureCloth3D(geometry: Geometry3D) {
  return bindings.get(geometry)
}
const key = Symbol('figure draws')
const draws = (into?: Context) => partOf(key, () => new Map<string, { parts: Geometry3D[]; order: number[] }>(), into)
function checked<Value>(result: Result<Value>) {
  if (result.ok) return result.value
  const { message, fix } = result.problems[0]!
  throw new Error(message + ' ' + fix)
}
type Options = Pick<Parameters<OpenStage>[0], 'manifest' | 'read'>
export async function loadFigureDraws3D(backend: GraphicsBackend3D, options: Options, own: Context) {
  const { manifest } = options
  if (!manifest.content.some((entry) => entry.kind === 'figure3D')) return options
  const cache = new Map<string, Promise<Blob>>()
  function read(path: string) {
    let result = cache.get(path)
    if (!result) cache.set(path, (result = options.read(path)))
    return result
  }
  const bytes = async (path: string) => new Uint8Array(await (await read(path)).arrayBuffer())
  const figures = checked(await loadFigures3D(manifest, bytes))
  const prepared = draws(own)
  let meshes: ReturnType<typeof meshSurface3D> | undefined
  let splats: ReturnType<typeof splatSurface3D> | undefined
  const surfaces = new Map<string, Geometry3D[]>()
  const figureModels = new Set<string>()
  for (const { id, model: modelId, rig, surface, names } of figures.values()) {
    figureModels.add(modelId)
    const original = manifest.assets.find((asset) => asset.id === modelId)!.path
    const path = surface === 'mesh' ? original : original.replace(/\.glb$/, '.splat.glb')
    // oxlint-disable-next-line no-await-in-loop
    const data = await bytes(path).catch((error: unknown) => {
      if (surface === 'mesh') throw error
      const figurePath = manifest.content.find((entry) => entry.id === id)!.path
      throw new Error(
        `${id} has "surface": "splat", but ${path} is not there. Run \`automata bake\`, or set "surface": "mesh" in ${figurePath}.`,
      )
    })
    const file = surface === 'mesh' ? checked(readGlb3D(path, data)) : checked(readSplats3D(path, data))
    const order = checked(remapJoints3D(rig, file, path, names))
    const skin = checked(readSkin3D(file, path))
    let parts: Geometry3D[]
    if ('meshes' in file) {
      meshes ??= meshSurface3D(backend)
      // oxlint-disable-next-line no-await-in-loop
      parts = surfaces.get(original) ?? (await meshes.prepareModel(file, path, skin))
      surfaces.set(original, parts)
    } else {
      const renderer = (splats ??= splatSurface3D(backend))
      parts = file.splats.map((points, index) => renderer.prepareSkin(points, skin.primitives[index]!))
    }
    const extras = file.source.extras
    const lattice = extras && typeof extras === 'object' && 'automataCloth' in extras ? extras.automataCloth : []
    const parsed = z.array(particle).max(256).safeParse(lattice)
    if (!parsed.success) throw Error(path + ' has an invalid cloth lattice.')
    const particles = parsed.data
    if (
      particles.some(
        (item) => item.neighbors.some((i) => i >= particles.length) || item.joints.some((i) => i >= order.length),
      )
    )
      throw Error(path + ' has an invalid cloth lattice.')
    let fitted: FigureCloth3D['surface']
    if ('splats' in file && particles.length && file.splats[0]?.cloth) {
      // A bound splat needs its source triangle for exact skinned interpolation.
      // oxlint-disable-next-line no-await-in-loop
      const model = checked(readGlb3D(original, await bytes(original)))
      const sourceSkin = checked(readSkin3D(model, original))
      meshes ??= meshSurface3D(backend)
      // oxlint-disable-next-line no-await-in-loop
      const sourceParts = surfaces.get(original) ?? (await meshes.prepareModel(model, original, sourceSkin))
      surfaces.set(original, sourceParts)
      const binding = sourceSkin.primitives[0]?.cloth
      if (binding && sourceParts.length === 1) {
        const geometry = sourceParts[0]!
        const triangles = file.splats[0].cloth.triangles
        if (triangles.some((value, i) => i % 4 === 0 && value * 33 >= geometry.vertices.length))
          throw Error(path + ' has an invalid source triangle.')
        fitted = {
          geometry,
          attributes: bindings.get(geometry)?.attributes ?? expanded(binding, model.meshes[0]!.indices),
          triangles,
        }
      }
    }
    parts.forEach((geometry, index) => {
      const binding = skin.primitives[index]!.cloth
      if (!binding || !particles.length) return
      if (binding.joints.some((i) => i >= particles.length))
        throw Error(path + ' references an unknown cloth particle.')
      const indices = 'meshes' in file ? file.meshes[index]!.indices : undefined
      const attributes = expanded(binding, indices)
      bindings.set(geometry, { attributes, particles, rig, order, ...(fitted && { surface: fitted }) })
    })
    prepared.set(id, { parts, order })
  }
  giveFigures3D(figures, own)
  return { manifest, read, figureModels }
}
export function drawFigure3D(
  figure: string,
  pose: { root?: readonly number[]; matrices: readonly number[] },
  { owner, material, color = 0xffffff }: { owner?: number; material?: string; color?: number } = {},
) {
  const prepared = draws().get(figure)
  if (!prepared) throw new Error(`List ${figure} as a figure3D file in automata.json.`)
  const { parts, order } = prepared
  const joints = new Float32Array(order.length * 12)
  for (const [index, joint] of order.entries()) {
    if (pose.matrices.length < (joint + 1) * 16) throw new Error(`The pose for ${figure} is missing joint ${joint}.`)
    for (let row = 0; row < 3; row++)
      for (let column = 0; column < 4; column++)
        joints[index * 12 + row * 4 + column] = pose.matrices[joint * 16 + column * 4 + row]!
  }
  const root = pose.root ?? pose.matrices
  queueFigure3D(
    parts,
    joints,
    { x: root[12]!, y: root[13]!, z: root[14]! },
    {
      ...(material && { material }),
      position3D: { x: 0, y: 0, z: 0 },
      color: '#' + color.toString(16).padStart(6, '0'),
      ...(owner !== undefined && { owner }),
    },
  )
}

function expanded(binding: { joints: number[]; weights: number[] }, indices?: number[]) {
  const attributes = new Float32Array((indices?.length ?? binding.joints.length / 4) * 8)
  for (let i = 0; i < attributes.length / 8; i++) {
    const start = (indices?.[i] ?? i) * 4
    for (let j = 0; j < 4; j++) {
      attributes[i * 8 + j] = binding.joints[start + j]!
      attributes[i * 8 + 4 + j] = binding.weights[start + j]!
    }
  }
  return attributes
}
