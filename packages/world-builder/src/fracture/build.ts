import { bakeDigest } from '@automataframework/3d/bake'
import { fracture } from '@automataframework/3d/scene'
import type { Vector3D } from '@automataframework/core'
import { projectScene } from '../asset-scene/scene.ts'
import { sceneProbes } from '../light/probes/trace.ts'
import { sceneStrokes } from '../light/paint/scene.ts'
import { sceneTriangles } from '../asset-place/convex.ts'
import type { preparePlacements } from '../asset-place/place.ts'
import { fracture3D } from './cells.ts'
import { encodeShards } from './record.ts'

export function fractureRecords(cwd: string, plan: string, placed: ReturnType<typeof preparePlacements>) {
  const source = projectScene(cwd, plan)
  const records = new Map<string, () => Uint8Array>()
  function add(id: string, settings: unknown, meshes: ArrayLike<number>[], material = '') {
    const options = fracture.parse(settings)
    const path = 'shards.' + id.replaceAll('/', '.') + '.bin'
    if (!/^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*$/.test(id) || records.has(path)) throw Error('Invalid fracture id ' + id)
    records.set(path, () => {
      const vertices: Vector3D[] = []
      const faces: Parameters<typeof fracture3D>[0]['faces'] = []
      const ids = new Map<string, number>()
      for (const mesh of meshes) {
        function index(at: number) {
          const x = mesh[at]!,
            y = mesh[at + 1]!,
            z = mesh[at + 2]!
          const key = [x, y, z].join(',')
          if (!ids.has(key)) ids.set(key, vertices.push({ x, y, z }) - 1)
          return ids.get(key)!
        }
        for (let offset = 0; offset < mesh.length; offset += 9)
          faces.push({ indices: [index(offset), index(offset + 3), index(offset + 6)], material })
      }
      return encodeShards(fracture3D({ vertices, faces }, options))
    })
  }
  for (const { id, components } of placed.assets)
    if (components?.fracture3D) add(id, components.fracture3D, placed.pieces.get(id)!)
  if (source) {
    const { pieces, sources } = source.componentObjects('fracture3D')
    for (const { path, bytes } of sources) placed.sources.push({ path, sha256: bakeDigest(bytes) })
    for (const item of pieces) {
      const finish = item.components?.material3D as { material?: string } | undefined
      add(
        item.id,
        item.components!.fracture3D,
        sceneTriangles(cwd, item, source.assets, placed.sources),
        finish?.material,
      )
    }
  }
  return {
    records,
    reflectionProbes: sceneProbes(cwd, plan, source),
    paintedLight: source && sceneStrokes(cwd, plan, source),
  }
}
