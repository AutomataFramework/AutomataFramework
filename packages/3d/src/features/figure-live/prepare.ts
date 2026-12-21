import { figureLayer3D } from '../draw-list/layers.ts'
import type { Context } from '@automataframework/core'
import type { Geometry3D } from '../backend/backend.ts'
import type { GraphicsBackend3D } from '../backend/index.ts'
import { own3D, dispose3D, type Lifetime3D } from '../bone-rows/lifetime.ts'
import { attributes3D } from '../skin-shaders/skin.ts'
import { meshVertices3D, animatedMesh3D } from '../mesh-surface/mesh.ts'
import { cloudVertices3D, animatedCloud3D } from '../splat-surface/splat.ts'
import { registry3D } from './api.ts'

export type PreparedFigure3D = { parts: Geometry3D[]; order: number[]; layerMask: number; lifetime?: Lifetime3D }
export function liveFigures3D(own: Context, backend: GraphicsBackend3D, draws: Map<string, PreparedFigure3D>) {
  const registry = registry3D(own)
  registry.prepare = (id, inputs, count) => {
    if (draws.has(id)) throw Error(`Figure "${id}" already exists.`)
    const lifetime: Lifetime3D = new Set()
    const parts: Geometry3D[] = []
    function release() {
      draws.delete(id)
      parts.length = 0
      dispose3D(lifetime)
    }
    const pack = inputs.map((part) => {
      const variants: Lifetime3D = new Set()
      lifetime.add(() => dispose3D(variants))
      return () => {
        dispose3D(variants)
        return own3D(variants, part.kind === 'mesh' ? meshVertices3D(part) : cloudVertices3D(part))
      }
    })
    try {
      for (const [index, part] of inputs.entries()) {
        const layer = figureLayer3D(part.layer)
        const mesh = part.kind === 'mesh'
        const program = backend.createProgram(mesh ? animatedMesh3D : animatedCloud3D)
        const texture =
          mesh &&
          own3D(
            lifetime,
            backend.createTexture(part.texture ?? { width: 1, height: 1, bytes: new Uint8Array(4).fill(255) }),
          )
        const vertices = pack[index]!()
        const skin = attributes3D(part, mesh ? part.indices : undefined)
        const geometry = backend.createGeometry({ program, vertices, skin, live: {}, ...(texture && { texture }) })
        geometry.layer = layer
        const bytes = vertices.byteLength + skin.byteLength + (texture ? texture.bytes.byteLength : 0)
        backend.account(bytes)
        lifetime.add(() => {
          geometry.live?.release?.()
          backend.account(-bytes)
        })
        parts.push(geometry)
      }
    } catch (error) {
      release()
      throw error
    }
    const draw = { parts, order: [...Array(count).keys()], lifetime, layerMask: 0xffffffff }
    draws.set(id, draw)
    return {
      release,
      draw,
      upload(index) {
        const geometry = parts[index]!
        geometry.vertices = pack[index]!()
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
