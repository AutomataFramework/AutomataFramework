import { coveredSkin } from './parts/surface.ts'
import { setCap } from './parts/mask.ts'
import { loadCard } from './parts/cards.ts'
import { bindMorphs } from './deform/morphs.ts'
import { regionBytes3D } from '../draw/figure.ts'
import { allLayers, figureLayer3D, layerMask3D } from './parts/layers.ts'
import { z } from 'zod'
import { type SimulationHost, type OpenStage, type Result } from '@automataframework/core'
import type { Geometry, BatchStore3D } from '../geometry/batches.ts'
import { loadFigures } from '../figure-content/read.ts'
import { giveFigures } from '../figure-content/play.ts'
import { readGlb } from '../models/model.ts'
import { readSplats } from '../models/splats.ts'
import { readSkin } from '../models/skins.ts'
import { remapJoints } from '../rig/rig.ts'
import { meshSurface3D } from '../surfaces/mesh.ts'
import { splatSurface3D } from '../surfaces/splat.ts'

import { clothParticleSchema, jointCollider, hairCollider, bindCloth } from './cloth/binding.ts'
import { draws } from './submit.ts'
function checked<Value>(result: Result<Value>) {
  if (result.ok) return result.value
  const { message, fix } = result.problems[0]!
  throw new Error(message + ' ' + fix)
}
type Options = Pick<Parameters<OpenStage>[0], 'manifest' | 'read'>
export async function loadFigureDraws3D(backend: BatchStore3D, options: Options, own: SimulationHost) {
  const { manifest } = options
  if (!manifest.content.some((entry) => entry.kind === 'figure3D')) return options
  const cache = new Map<string, Promise<Blob>>()
  function read(path: string) {
    let result = cache.get(path)
    if (!result) cache.set(path, (result = options.read(path)))
    return result
  }
  const bytes = async (path: string) => new Uint8Array(await (await read(path)).arrayBuffer())
  // A format 2 bake already contains the skeleton. Reuse its decoded points
  // when opening a splat-only actor. Legacy bakes can need clips from the source.
  const standalone = new Map<string, ReturnType<typeof readSplats>>()
  const figures = checked(
    await loadFigures(manifest, bytes, async (path) => {
      const data = await bytes(path).catch(() => undefined)
      if (!data) return
      const file = readSplats(path, data)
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
      surface === 'mesh' ? checked(readGlb(path, data)) : checked(standalone.get(path) ?? readSplats(path, data))
    const order = checked(remapJoints(rig, file, path, names))
    const skin = checked(readSkin(file, path))
    let parts: Geometry[]
    if ('meshes' in file) {
      meshes ??= meshSurface3D(backend)
      // oxlint-disable-next-line no-await-in-loop
      parts = await meshes.prepareModel(file, path, skin)
    } else {
      const renderer = (splats ??= splatSurface3D(backend))
      parts = file.splats.map((points, index) => renderer.prepareSkin(points, skin.primitives[index]!))
    }
    const modelExtras = file.source.extras
    const colliders = z
      .array(jointCollider)
      .max(32)
      .safeParse(
        modelExtras && typeof modelExtras === 'object' && 'automataClothColliders' in modelExtras
          ? modelExtras.automataClothColliders
          : [],
      )
    if (!colliders.success || colliders.data.some(({ joint }) => joint >= rig.joints.length))
      throw Error(path + ' has invalid cloth colliders.')
    const hair = z
      .array(hairCollider)
      .max(128)
      .safeParse(
        modelExtras && typeof modelExtras === 'object' && 'automataHairColliders' in modelExtras
          ? modelExtras.automataHairColliders
          : [],
      )
    if (!hair.success || hair.data.some(({ joint }) => joint >= rig.joints.length))
      throw Error(path + ' has invalid hair colliders.')
    const lattice =
      modelExtras && typeof modelExtras === 'object' && 'automataCloth' in modelExtras ? modelExtras.automataCloth : []
    const parsed = z.array(clothParticleSchema).max(1024).safeParse(lattice)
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
      if (extras && typeof extras === 'object' && 'automataSlot' in extras && extras.automataSlot === 'covered')
        coveredSkin.set(geometry, true)
      loadCard(geometry, extras, 'meshes' in file)
      if ('meshes' in file && extras && typeof extras === 'object' && 'automataCapFor' in extras)
        setCap(geometry, z.int().min(0).max(255).parse(extras.automataCapFor))
      const indices = 'meshes' in file ? file.meshes[index]!.indices : undefined
      if ('meshes' in file) bindMorphs(geometry, file.meshes[index]!.morphs, indices)
      if (regions) {
        geometry.regions = regionBytes3D(regions, indices)
        geometry.bodyRegions =
          (!!modelExtras &&
            typeof modelExtras === 'object' &&
            'automataRegions' in modelExtras &&
            modelExtras.automataRegions === 1) ||
          ('splats' in file && !!file.splats[index]!.atlasUV && regions.some((region) => region >= 17 && region <= 46))
      }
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
      bindCloth(geometry, { attributes, particles, colliders: colliders.data, hairColliders: hair.data, rig, order })
    })
    const mask =
      modelExtras && typeof modelExtras === 'object' && 'automataLayerMask' in modelExtras
        ? modelExtras.automataLayerMask
        : allLayers
    if (typeof mask !== 'number') throw Error(path + ' has an invalid layer mask.')
    prepared.set(id, { rig, parts, order, layerMask: layerMask3D(mask) })
  }
  giveFigures(figures, own)
  return { manifest, read, figureModels }
}
