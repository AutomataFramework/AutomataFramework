import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { resolveScene, type Prefab, type Scene3D } from '@automataframework/3d/scene'
import { z } from 'zod'
import { local } from '../asset-settings/local.ts'

const listing = z.object({
  content: z.array(z.object({ id: z.string(), kind: z.string(), path: z.string().optional() })),
})

export function projectScene(cwd: string, plan: string) {
  const root = join(cwd, 'public')
  const manifest = local(root, 'automata.json')
  if (!existsSync(manifest)) return
  const data = JSON.parse(readFileSync(manifest, 'utf8'))
  const { content } = listing.parse(data)
  const scenes = content.filter(({ kind }) => kind === 'scene3D')
  const single = scenes.length === 1 && content.filter(({ kind }) => kind === 'sectors3D').length === 1
  const entry = single ? scenes[0] : scenes.find(({ id }) => id === plan)
  function read(path?: string) {
    if (!path || !/^(?:[\w.-]+\/)*[\w.-]+\.json$/.test(path) || path.split('/').includes('..')) return
    const file = local(root, path)
    // A geometry-only build can run before the other game files have been copied.
    if (existsSync(file)) return { bytes: readFileSync(file), path: 'public/' + path }
  }
  const file = read(entry?.path)
  if (!file) return
  const scene: Scene3D = JSON.parse(file.bytes.toString())
  function componentObjects(component: 'fracture3D' | 'reflectionProbe3D' | 'lightPortal3D') {
    const sources = [file!]
    const prefabs = new Map<string, Prefab>()
    const groups = new Set([scene.objects ?? [], ...Object.values(scene.prefabs ?? {}).map((group) => group.objects)])
    let enabled = false
    for (const objects of groups)
      for (const item of objects) {
        if (
          item.components?.[component] !== undefined ||
          Object.values(item.overrides ?? {}).some((change) => change.components?.[component] !== undefined)
        )
          enabled = true
        if (!item.prefab || prefabs.has(item.prefab) || Object.hasOwn(scene.prefabs ?? {}, item.prefab)) continue
        const input = read(content.find(({ kind, id }) => kind === 'prefab3D' && id === item.prefab)?.path)
        if (!input) continue
        const prefab: Prefab = JSON.parse(input.bytes.toString())
        prefabs.set(item.prefab, prefab)
        sources.push(input)
        groups.add(prefab.objects)
      }
    const pieces = enabled
      ? resolveScene(scene, undefined, Object.fromEntries(prefabs)).objects.filter(
          (item) => item.components?.[component] !== undefined,
        )
      : []
    return { pieces, sources: pieces.length ? sources : [] }
  }
  return { scene, componentObjects, assets: data.assets as { id: string; path: string }[] | undefined }
}
