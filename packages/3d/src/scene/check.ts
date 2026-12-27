import { readModel } from '../models/splats.ts'
import type { LinkCheck, Path, Problem } from '@automataframework/core'
import type { Scene3D } from './schema.ts'
import { listedPrefabs } from './resolve.ts'
import { references } from '../prefabs/links.ts'

const located = Symbol('located')
/** Checks links from scenes to other resources. */
export const sceneCheck = {
  kind: 'scene3D',
  locate(file, lineOf) {
    Object.defineProperty(file, located, { value: lineOf, configurable: true })
  },
  problems({
    manifest,
    files,
    readModelBytes,
  }: Parameters<LinkCheck['problems']>[0] & { readModelBytes?: (path: string) => Uint8Array }) {
    const result: Problem[] = []
    const models = new Map(
      manifest.assets.filter((asset) => asset.kind === 'model3D').map((asset) => [asset.id, asset]),
    )
    const supported = new Map<string, boolean>()
    const prefabs = listedPrefabs({ manifest, files })
    for (const entry of manifest.content) {
      const scene = files[entry.id] as Scene3D | undefined
      if (!['scene3D', 'prefab3D'].includes(entry.kind) || !Array.isArray(scene?.objects)) continue
      const lineOf = (scene as { [located]?: (path: Path) => number })[located]
      for (const row of references(scene, (id) => prefabs.get(id))) {
        if (row.kind !== 'model' && row.kind !== 'surface') continue
        let reason = row.reason
        if (row.kind === 'model' && !models.has(row.to)) reason = 'needs a model3D asset named'
        const asset = models.get(row.to)
        if (row.surface && asset && readModelBytes) {
          const key = row.surface + '/' + asset.id
          if (!supported.has(key))
            supported.set(key, readModel({ ...asset, surface: row.surface }, readModelBytes(asset.path)).ok)
          if (!supported.get(key))
            reason =
              row.surface === 'splat' ? 'requests splats from the mesh' : 'requests triangles from the splat model'
        }
        if (!reason) continue
        const fix =
          row.kind === 'model'
            ? 'List the model in automata.json.'
            : row.surface === 'mesh'
              ? 'Set the surface to "splat".'
              : 'Set the surface to "mesh".'
        result.push({
          file: entry.path,
          line: lineOf?.(row.field) ?? 1,
          message: '"' + row.from + '" ' + reason + ' "' + row.to + '".',
          fix,
        })
      }
    }
    return result
  },
} satisfies LinkCheck
