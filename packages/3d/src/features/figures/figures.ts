import { regionBytes3D } from '../draw-list/figure.ts'
import { figureLayer3D, layerMask3D } from '../draw-list/layers.ts'
import { own3D } from '../bone-rows/lifetime.ts'
import type { PreparedFigure3D } from '../figure-live/prepare.ts'
import { boneRows3D } from '../bone-rows/rows.ts'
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

const number = z.number()
const joint = z.int().nonnegative()
const weight = number.min(0).max(1)
const triple = z.tuple([number, number, number])
const particle = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('spring'),
    region: z.enum(['hair', 'hem', 'soft']),
    parent: z.int().min(-1),
    pinned: z.boolean(),
    position: triple,
    joints: z.tuple([joint, joint, joint, joint]),
    weights: z.tuple([weight, weight, weight, weight]),
  }),
  z.object({ kind: z.literal('flexion'), joint, direction: triple, gain: number.nonnegative() }),
])
export type FigureCloth3D = {
  particles: z.infer<typeof particle>[]
  rig: Rig3D
  order: number[]
  attributes: Float32Array
}
const bindings = new WeakMap<Geometry3D, FigureCloth3D>()
export function figureCloth3D(geometry: Geometry3D) {
  return bindings.get(geometry)
}
const key = Symbol('figure draws')
export const draws = (into?: Context) => partOf(key, () => new Map<string, PreparedFigure3D>(), into)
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
  // Format 2 includes the skeleton. Legacy bakes can need clips from the source.
  const standalone = new Map<string, ReturnType<typeof readSplats3D>>()
  const figures = checked(
    await loadFigures3D(manifest, bytes, async (path) => {
      const data = await bytes(path).catch(() => undefined)
      if (!data) return
      const file = readSplats3D(path, data)
      standalone.set(path, file)
      if (file.ok && file.value.splats.some((part) => part.cloth)) return file.value
    }),
  )
  const prepared = draws(own)
  let meshes: ReturnType<typeof meshSurface3D> | undefined
  let splats: ReturnType<typeof splatSurface3D> | undefined
  const figureModels = new Set<string>()
  for (const { id, model, rig, surface, names } of figures.values()) {
    figureModels.add(model)
    const original = manifest.assets.find((asset) => asset.id === model)!.path
    const path = surface === 'mesh' ? original : original.replace(/\.glb$/, '.splat.glb')
    // oxlint-disable-next-line no-await-in-loop
    const data = await bytes(path).catch((error: unknown) => {
      if (surface === 'mesh') throw error
      const figurePath = manifest.content.find((entry) => entry.id === id)!.path
      throw new Error(
        `${id} has "surface": "splat", but ${path} is not there. Run \`automata bake\`, or set "surface": "mesh" in ${figurePath}.`,
      )
    })
    const file =
      surface === 'mesh' ? checked(readGlb3D(path, data)) : checked(standalone.get(path) ?? readSplats3D(path, data))
    const order = checked(remapJoints3D(rig, file, path, names))
    const skin = checked(readSkin3D(file, path))
    let parts: Geometry3D[]
    if ('meshes' in file) {
      meshes ??= meshSurface3D(backend)
      // oxlint-disable-next-line no-await-in-loop
      parts = await meshes.prepareModel(file, path, skin)
    } else {
      const renderer = (splats ??= splatSurface3D(backend))
      const extras = file.source.asset.extras as { automataBake?: { format?: number } } | undefined
      parts = file.splats.map((points, index) => {
        // Legacy bakes store Gaussian sigma. The skinned shader takes a unit disc at half maximum.
        if (extras?.automataBake?.format === 1 && !points.regions)
          points = { ...points, scales: points.scales.map((scale) => scale * Math.sqrt(2 * Math.LN2)) }
        return renderer.prepareSkin(points, skin.primitives[index]!)
      })
    }
    const modelExtras = file.source.extras
    const lattice =
      modelExtras && typeof modelExtras === 'object' && 'automataCloth' in modelExtras ? modelExtras.automataCloth : []
    const parsed = z.array(particle).max(128).safeParse(lattice)
    if (!parsed.success) throw Error(path + ' has an invalid cloth lattice.')
    const particles = parsed.data
    if (
      particles.some((item, index) =>
        item.kind === 'flexion'
          ? item.joint >= order.length
          : item.parent >= index ||
            (item.parent >= 0 && particles[item.parent]?.kind !== 'spring') ||
            item.joints.some((i) => i >= order.length),
      )
    )
      throw Error(path + ' has an invalid cloth lattice.')
    parts.forEach((geometry, index) => {
      const { extras, regions } = 'meshes' in file ? file.meshes[index]! : file.splats[index]!
      geometry.layer = figureLayer3D(
        extras && typeof extras === 'object' && 'automataLayer' in extras ? extras.automataLayer : undefined,
      )
      const indices = 'meshes' in file ? file.meshes[index]!.indices : undefined
      if (regions) geometry.regions = regionBytes3D(regions, indices)
      const binding = skin.primitives[index]!.cloth
      if (!binding || !particles.length) return
      if (binding.joints.some((i) => i >= particles.length))
        throw Error(path + ' references an unknown cloth particle.')
      const attributes = new Float32Array((indices?.length ?? binding.joints.length / 4) * 8)
      for (let i = 0; i < attributes.length / 8; i++) {
        const start = (indices?.[i] ?? i) * 4
        for (let j = 0; j < 4; j++) {
          attributes[i * 8 + j] = binding.joints[start + j]!
          attributes[i * 8 + 4 + j] = binding.weights[start + j]!
        }
      }
      bindings.set(geometry, { attributes, particles, rig, order })
    })
    const mask =
      modelExtras && typeof modelExtras === 'object' && 'automataLayerMask' in modelExtras
        ? modelExtras.automataLayerMask
        : 0xffffffff
    if (typeof mask !== 'number') throw Error(path + ' has an invalid layer mask.')
    prepared.set(id, { parts, order, layerMask: layerMask3D(mask) })
  }
  giveFigures3D(figures, own)
  return { manifest, read, figureModels }
}
export function drawFigure3D(
  figure: string,
  pose: { root?: readonly number[]; matrices: readonly number[] },
  options: { owner?: number; material?: string; color?: number; layerMask?: number; tag?: unknown } = {},
) {
  const prepared = draws().get(figure)
  if (!prepared) throw new Error(`List ${figure} as a figure3D file in automata.json.`)
  const { parts, order } = prepared
  const { owner, material, color = 0xffffff, layerMask = prepared.layerMask, tag } = options
  const mask = layerMask3D(layerMask)
  const joints = own3D(prepared.lifetime, boneRows3D(order, pose.matrices))
  const root = pose.root ?? pose.matrices
  queueFigure3D(
    { parts, root: { x: root[12]!, y: root[13]!, z: root[14]! }, data: { figure, joints, layerMask: mask, tag } },
    {
      ...(material && { material }),
      position3D: { x: 0, y: 0, z: 0 },
      color: '#' + color.toString(16).padStart(6, '0'),
      ...(owner !== undefined && { owner }),
    },
  )
}

const textureKey = (source: object) =>
  'offsets' in source && source.offsets instanceof Float32Array ? source.offsets : source
/** Each layer has its own attributes but shares one offset texture per actor. */
export function figureTextureCache3D<Texture>() {
  const textures = new WeakMap<object, Texture>()
  const revisions = new WeakMap<object, number>()
  return {
    get: (source: object) => textures.get(textureKey(source)),
    set: (source: object, texture: Texture) => textures.set(textureKey(source), texture),
    changed(source: object) {
      if (!('revision' in source) || typeof source.revision !== 'number') return true
      const id = textureKey(source)
      if (revisions.get(id) === source.revision) return false
      revisions.set(id, source.revision)
      return true
    },
  }
}
