import { drawBox } from '../draw/commands.ts'
import { drawFigure } from './submit.ts'
import { cardLayer } from './parts/cards.ts'
import { bindMorphs } from './deform/morphs.ts'
import { capacity, keepSlot, resized } from './parts/buffers.ts'
import { setCap, maskPart, visibility } from './parts/mask.ts'
import type { FigureMask } from './api.ts'
import { filteredBytes, prepareSplats } from './splats/levels.ts'
import { posedRows, regionBytes3D } from '../draw/figure.ts'
import { allLayers, figureLayer3D } from './parts/layers.ts'
import type { SimulationHost } from '@automataframework/core'
import type { Geometry } from '../geometry/batches.ts'
import type { BatchStore3D } from '../geometry/batches.ts'
import { own as sceneOwn, dispose, replaceable3D, type Lifetime } from '../geometry/lifetime.ts'
import { attributes3D } from '../surfaces/skin.ts'
import { meshVertices3D, animatedMesh3D } from '../surfaces/mesh.ts'
import { cloudVertices3D, animatedCloud3D } from '../surfaces/splat.ts'
import { registry3D } from './api.ts'
import { type PreparedFigure, surfaceState } from './overlays/overlays.ts'
import { cloudSurface } from './parts/surface.ts'

const looseDrawing = Symbol.for('@automataframework/3d/loose')
export function liveFigures3D(own: SimulationHost, backend: BatchStore3D, draws: Map<string, PreparedFigure>) {
  const registry = registry3D(own)
  own.parts.set(looseDrawing, { drawFigure, drawBox })
  registry.prepare = (id, inputs, rig) => {
    const count = rig.joints.length
    if (draws.has(id)) throw Error(`Figure "${id}" already exists.`)
    const lifetime: Lifetime = new Set()
    const clothLifetime: Lifetime = new Set()
    lifetime.add(() => dispose(clothLifetime))
    const parts: Geometry[] = []
    const white = { width: 1, height: 1, bytes: new Uint8Array(4).fill(255) }
    function release() {
      draws.delete(id)
      parts.length = 0
      dispose(lifetime)
    }
    const identity = new Float32Array(count * 12)
    for (let i = 0; i < count; i++) identity.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], i * 12)
    const masks: FigureMask[] = inputs.map(() => ({}))
    const charges: number[] = []
    const textures = inputs.map(() => new Set<() => void>())
    function configure(index: number) {
      const part = inputs[index]!
      const geometry = parts[index]!
      if (part.kind === 'mesh') bindMorphs(geometry, part.morphs, part.indices)
      if (part.kind === 'cloud') cloudSurface.set(geometry, part)
      geometry.layer = figureLayer3D(part.layer)
      setCap(geometry, part.kind === 'mesh' ? part.capFor : undefined)
      if (part.kind === 'mesh' && part.afterFinish)
        cardLayer.set(geometry, { layer: geometry.layer, afterFinish: true })
      else cardLayer.delete(geometry)
      if (part.regions) geometry.regions = regionBytes3D(part.regions, part.kind === 'mesh' ? part.indices : undefined)
      else delete geometry.regions
    }
    function account(index: number) {
      const geometry = parts[index]!
      const mesh = geometry.program?.pass === 'mesh'
      const points = geometry.vertices.length / (mesh ? 11 : 16)
      const size = resized.get(geometry) ? capacity(points) : points
      const needed =
        (size * (geometry.vertices.byteLength + geometry.skin!.byteLength)) / points +
        (geometry.texture?.bytes.byteLength ?? 0) +
        (geometry.regions?.length ?? 0) +
        filteredBytes(geometry) +
        (visibility.get(geometry)?.bytes.length ?? 0)
      const previous = charges[index] ?? 0
      const bytes = resized.get(geometry) ? Math.max(previous, needed) : needed
      backend.account(bytes - previous)
      charges[index] = bytes
    }
    const pack = inputs.map((_, index) =>
      replaceable3D(lifetime, () => {
        const part = inputs[index]!
        return part.kind === 'mesh' ? meshVertices3D(part) : cloudVertices3D(part)
      }),
    )
    try {
      for (const [index, part] of inputs.entries()) {
        const mesh = part.kind === 'mesh'
        const program = backend.createProgram(mesh ? animatedMesh3D : animatedCloud3D)
        const texture = mesh && sceneOwn(textures[index]!, backend.createTexture(part.texture ?? { ...white }))
        const vertices = pack[index]!()
        const skin = attributes3D(part, mesh ? part.indices : undefined)
        const geometry = backend.createGeometry({
          program,
          vertices,
          skin,
          live: sceneOwn(lifetime, {}),
          ...(texture && { texture }),
        })
        parts.push(geometry)
        lifetime.add(() => {
          geometry.live?.release?.()
          dispose(textures[index]!)
          backend.account(-(charges[index] ?? 0))
        })
        configure(index)
        if (!mesh) prepareSplats(geometry)
        account(index)
      }
    } catch (error) {
      release()
      throw error
    }
    const draw = { rig, parts, order: [...Array(count).keys()], lifetime, layerMask: allLayers }
    draws.set(id, draw)
    return {
      release,
      draw,
      clothLifetime,
      configure(index, changes) {
        const part = inputs[index]!
        const geometry = parts[index]!
        if (changes.replace) {
          resized.set(geometry, true)
          masks[index] = {}
          if (part.kind === 'mesh') {
            dispose(textures[index]!)
            geometry.texture = sceneOwn(textures[index]!, backend.createTexture(part.texture ?? { ...white }))
          }
        }
        if (changes.replace || changes.regions) configure(index)
        if (changes.mask) masks[index] = structuredClone(changes.mask)
        if (changes.posed === true) posedRows.set(geometry, identity)
        if (changes.posed === false) posedRows.delete(geometry)
        if (changes.replace || changes.posed !== undefined) {
          const skin = attributes3D(part, part.kind === 'mesh' ? part.indices : undefined)
          if (posedRows.get(geometry)) {
            skin.fill(0)
            for (let i = 4; i < skin.length; i += 8) skin[i] = 1
          }
          geometry.skin = skin
        }
        maskPart(geometry, part, masks[index]!)
      },
      upload(index) {
        const geometry = parts[index]!
        const state = surfaceState.get(geometry)
        if (state) delete state.project
        geometry.vertices = pack[index]!()
        keepSlot(geometry, geometry, 'base')
        if (geometry.program?.pass === 'splat') prepareSplats(geometry)
        account(index)
        geometry.live!.dirty = true
      },
    }
  }
  return {
    flush() {
      for (const { dirty, upload } of registry.figures.values()) {
        for (const index of dirty) upload(index)
        dirty.clear()
      }
    },
    close() {
      for (const live of registry.figures.values()) live.release()
      registry.figures.clear()
      own.parts.delete(looseDrawing)
      delete registry.prepare
    },
  }
}
