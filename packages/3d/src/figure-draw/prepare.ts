import { filteredBytes, prepareSplats } from './splats/levels.ts'
import { regionBytes3D } from '../draw/figure.ts'
import { allLayers, figureLayer3D } from '../draw/layers.ts'
import type { SimulationHost } from '@automataframework/core'
import type { Geometry } from '../geometry/batches.ts'
import type { BatchStore3D } from '../geometry/batches.ts'
import { own as sceneOwn, dispose, replaceable3D, type Lifetime } from '../geometry/lifetime.ts'
import { attributes3D } from '../surfaces/skin.ts'
import { meshVertices3D, animatedMesh3D } from '../surfaces/mesh.ts'
import { cloudVertices3D, animatedCloud3D } from '../surfaces/splat.ts'
import { registry3D } from './api.ts'
export type PreparedFigure = { parts: Geometry[]; order: number[]; layerMask: number; lifetime?: Lifetime }
export function liveFigures3D(own: SimulationHost, backend: BatchStore3D, draws: Map<string, PreparedFigure>) {
  const registry = registry3D(own)
  registry.prepare = (id, inputs, count) => {
    if (draws.has(id)) throw Error(`Figure "${id}" already exists.`)
    const lifetime: Lifetime = new Set()
    const parts: Geometry[] = []
    const white = { width: 1, height: 1, bytes: new Uint8Array(4).fill(255) }
    function release() {
      draws.delete(id)
      parts.length = 0
      dispose(lifetime)
    }
    function regions(index: number, values: Uint8Array) {
      const part = inputs[index]!
      const geometry = parts[index]!
      const bytes = regionBytes3D(values, part.kind === 'mesh' ? part.indices : undefined)
      if (!geometry.regions) backend.account(bytes.length)
      geometry.regions = bytes
    }
    const pack = inputs.map((part) =>
      replaceable3D(lifetime, () => (part.kind === 'mesh' ? meshVertices3D(part) : cloudVertices3D(part))),
    )
    try {
      for (const [index, part] of inputs.entries()) {
        const mesh = part.kind === 'mesh'
        const program = backend.createProgram(mesh ? animatedMesh3D : animatedCloud3D)
        const texture = mesh && sceneOwn(lifetime, backend.createTexture(part.texture ?? white))
        const vertices = pack[index]!()
        const skin = attributes3D(part, mesh ? part.indices : undefined)
        const geometry = backend.createGeometry({ program, vertices, skin, live: {}, ...(texture && { texture }) })
        geometry.layer = figureLayer3D(part.layer)
        const bytes = vertices.byteLength + skin.byteLength + (texture ? texture.bytes.byteLength : 0)
        backend.account(bytes)
        lifetime.add(() => {
          geometry.live?.release?.()
          backend.account(-bytes - (geometry.regions?.length ?? 0) - filteredBytes(geometry))
        })
        parts.push(geometry)
        if (part.regions) regions(index, part.regions)
        if (!mesh) backend.account(filteredBytes(prepareSplats(geometry)))
        delete part.regions
      }
    } catch (error) {
      release()
      throw error
    }
    const draw = { parts, order: [...Array(count).keys()], lifetime, layerMask: allLayers }
    draws.set(id, draw)
    return {
      release,
      draw,
      regions,
      upload(index) {
        const geometry = parts[index]!
        geometry.vertices = pack[index]!()
        if (geometry.program?.pass === 'splat') {
          const before = filteredBytes(geometry)
          backend.account(filteredBytes(prepareSplats(geometry)) - before)
        }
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
      delete registry.prepare
    },
  }
}
