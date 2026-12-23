import { readModel3D } from '../models/splats.ts'
import type { LinkCheck, Path, Problem } from '@automataframework/core'
import type { Scene3D, SceneObject3D } from './schema.ts'

type Row = {
  from: string
  field: Path
  to: string
  kind: 'parent' | 'prefab' | 'override' | 'model' | 'surface'
  line: number
  surface?: 'mesh' | 'splat'
  reason?: string
}
function references(file: Scene3D, lineOf: (path: Path) => number) {
  const rows: Row[] = []
  const groups = new Map(Object.entries(file.prefabs ?? {}))
  function target(prefab: string | undefined, path: string) {
    let item: SceneObject3D | undefined
    for (const part of path.split('/')) {
      item = prefab ? groups.get(prefab)?.objects.find((object) => object.id === part) : undefined
      prefab = item?.prefab
    }
    return item
  }
  function inspect(list: SceneObject3D[], group?: string) {
    const names = new Map(list.map((item) => [item.id, item]))
    for (const [index, item] of list.entries()) {
      const from = group ? group + '/' + item.id : item.id
      const base: Path = group ? ['prefabs', group, 'objects', index] : ['objects', index]
      function add(kind: Row['kind'], to: string, path: Path, reason?: string, surface?: SceneObject3D['surface']) {
        const field = [...base, ...path]
        rows.push({
          ...(surface ? { surface } : {}),
          from,
          field,
          to,
          kind,
          line: lineOf(field),
          ...(reason ? { reason } : {}),
        })
      }
      if (item.parent)
        add('parent', item.parent, ['parent'], names.has(item.parent) ? undefined : 'has no parent named')
      if (item.prefab)
        add('prefab', item.prefab, ['prefab'], groups.has(item.prefab) ? undefined : 'uses a missing prefab')
      if (item.model) add('model', item.model, ['model'])
      if (item.surface && item.model) add('surface', item.model, ['surface'], undefined, item.surface)
      for (const [path, change] of Object.entries(item.overrides ?? {})) {
        const original = target(item.prefab, path)
        const field = ['overrides', path]
        add('override', path, field, original ? undefined : 'has no override target')
        if (change.model) add('model', change.model, [...field, 'model'])
        const model = change.model ?? original?.model
        const surface = change.surface ?? (change.model ? original?.surface : undefined)
        if (model && surface)
          add('surface', model, [...field, change.surface ? 'surface' : 'model'], undefined, surface)
      }
    }
  }
  inspect(file.objects)
  for (const [name, group] of groups) inspect(group.objects, name)
  for (const kind of ['parent', 'prefab']) {
    const edges = new Map<string, Row[]>()
    for (const row of rows) {
      if (row.kind !== kind || row.reason) continue
      const from = kind === 'parent' ? row.from : row.from.split('/')[0]!
      if (kind === 'prefab' && !row.from.includes('/')) continue
      const list = edges.get(from) ?? []
      list.push(row)
      edges.set(from, list)
    }
    const active = new Set<string>(),
      done = new Set<string>()
    function visit(name: string) {
      if (done.has(name)) return
      active.add(name)
      for (const row of edges.get(name) ?? []) {
        const next = kind === 'parent' ? name.slice(0, name.lastIndexOf('/') + 1) + row.to : row.to
        if (active.has(next)) row.reason = 'closes a ' + kind + ' loop through'
        else visit(next)
      }
      active.delete(name)
      done.add(name)
    }
    for (const name of edges.keys()) visit(name)
  }
  return rows
}
const located = Symbol('located')
export const sceneCheck3D = {
  kind: 'scene3D',
  locate(file, lineOf) {
    Object.defineProperty(file, located, { value: references(file as Scene3D, lineOf), configurable: true })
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
    for (const entry of manifest.content) {
      const scene = files[entry.id]
      if (entry.kind !== 'scene3D' || !scene || typeof scene !== 'object') continue
      for (const row of (scene as { [located]?: Row[] })[located] ?? references(scene as Scene3D, () => 1)) {
        let reason = row.reason
        if (row.kind === 'model' && !models.has(row.to)) reason = 'needs a model3D asset named'
        const asset = models.get(row.to)
        if (row.surface && asset && readModelBytes) {
          const key = row.surface + '/' + asset.id
          if (!supported.has(key))
            supported.set(key, readModel3D({ ...asset, surface: row.surface }, readModelBytes(asset.path)).ok)
          if (!supported.get(key))
            reason =
              row.surface === 'splat' ? 'requests splats from the mesh' : 'requests triangles from the splat model'
        }
        if (!reason) continue
        const fix = {
          parent: 'Choose another object in this list as the parent.',
          prefab: 'Choose a prefab that does not contain this instance.',
          override: 'Use an object path inside the prefab.',
          model: 'List the model in automata.json.',
          surface: row.surface === 'mesh' ? 'Set the surface to "splat".' : 'Set the surface to "mesh".',
        }[row.kind]
        result.push({
          file: entry.path,
          line: row.line,
          message: '"' + row.from + '" ' + reason + ' "' + row.to + '".',
          fix,
        })
      }
    }
    return result
  },
} satisfies LinkCheck
