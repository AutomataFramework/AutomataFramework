import type { ContentProblem, Path, ProjectView, Reference } from '@automataframework/core'
import type { ZodType } from 'zod'
import { patch } from './patch.ts'
import type { ObjectGroup3D, SceneObject3D } from './objects.ts'

type Source = ObjectGroup3D & { id: string; kind: string; prefabs?: Record<string, ObjectGroup3D> | undefined }
type Lookup = (id: string) => ObjectGroup3D | undefined
const invalidOverride = 'has an incomplete or invalid override for'
type Row = {
  from: string
  field: Path
  to: string
  kind: 'parent' | 'prefab' | 'override' | 'model' | 'surface'
  surface?: 'mesh' | 'splat'
  reason?: string
}
export function overrideTarget(
  groups: ReadonlyMap<string, ObjectGroup3D>,
  external: Lookup,
  prefab: string | undefined,
  path: string,
) {
  let item: SceneObject3D | undefined
  let inline = true
  const parts = path.split('/')
  let inherited: unknown
  for (const [index, part] of parts.entries()) {
    if (!prefab) return
    const group: ObjectGroup3D | undefined = inline ? groups.get(prefab) : undefined
    inline = !!group
    item = (group ?? external(prefab))?.objects.find((object) => object?.id === part)
    prefab = item?.prefab
    const changes = item?.overrides?.[parts.slice(index + 1).join('/')]
    if (changes) inherited = patch(changes, inherited)
  }
  return item ? (patch(item, inherited) as SceneObject3D) : undefined
}

function invalidComponents(
  original: SceneObject3D,
  changes: Record<string, unknown>,
  components: Record<string, ZodType>,
) {
  return Object.keys(changes).filter(
    (name) => !components[name]?.safeParse(patch(original.components?.[name], changes[name])).success,
  )
}

export function references(file: Source, external: Lookup, components?: Record<string, ZodType>) {
  const rows: Row[] = []
  const groups = new Map(Object.entries(file.prefabs ?? {}))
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
          ...(reason ? { reason } : {}),
        })
      }
      if (item.parent)
        add('parent', item.parent, ['parent'], names.has(item.parent) ? undefined : 'has no parent named')
      if (item.prefab) add('prefab', item.prefab, ['prefab'])
      if (item.model) add('model', item.model, ['model'])
      if (item.surface && item.model) add('surface', item.model, ['surface'], undefined, item.surface)
      for (const [path, change] of Object.entries(item.overrides ?? {})) {
        const original = overrideTarget(groups, external, item.prefab, path)
        const field = ['overrides', path]
        add('override', path, field, original ? undefined : 'has no override target')
        if (original && components && change.components)
          for (const name of invalidComponents(original, change.components, components))
            add('override', name, [...field, 'components', name], invalidOverride)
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
  markLoops(rows, groups)
  return rows
}

function markLoops(rows: Row[], groups: ReadonlyMap<string, ObjectGroup3D>) {
  for (const kind of ['parent', 'prefab']) {
    const edges = new Map<string, Row[]>()
    for (const row of rows) {
      if (row.kind !== kind || row.reason) continue
      const from = kind === 'parent' ? row.from : row.from.split('/')[0]!
      if (kind === 'prefab' && (!row.from.includes('/') || !groups.has(row.to))) continue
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
}

export function prefabReferences(file: Source): Reference[] {
  const links: Reference[] = []
  const local = Object.keys(file.prefabs ?? {})
  function inspect(group: ObjectGroup3D, base: string[]) {
    for (const [index, { prefab }] of group.objects.entries()) {
      if (!prefab || local.includes(prefab)) continue
      links.push({
        kind: 'prefab3D',
        id: prefab,
        path: [...base, 'objects', index, 'prefab'],
        ...(local.length && { reserved: local }),
      })
    }
  }
  inspect(file, [])
  for (const [name, group] of Object.entries(file.prefabs ?? {})) inspect(group, ['prefabs', name])
  return links
}

function reaches(start: string, id: string, external: Lookup) {
  const pending = [start]
  const seen = new Set<string>()
  while (pending.length) {
    const name = pending.pop()!
    if (name === id) return true
    if (seen.has(name)) continue
    seen.add(name)
    for (const item of external(name)?.objects ?? []) if (item?.prefab) pending.push(item.prefab)
  }
  return false
}

export function projectPrefabs(project: ProjectView): Lookup {
  return (id) => {
    const key = project.find('prefab3D', id)
    const target = key ? (project.file(key) as ObjectGroup3D | undefined) : undefined
    return Array.isArray(target?.objects) ? target : undefined
  }
}

export function checkLinks(
  source: Source,
  project: ProjectView,
  components: Record<string, ZodType>,
): ContentProblem[] {
  const file = project.find(source.kind, source.id)
  if (!file) return []
  const external = projectPrefabs(project)
  const problems: ContentProblem[] = []
  for (const row of references(source, external, components)) {
    if (source.kind === 'prefab3D' && row.kind === 'prefab' && reaches(row.to, source.id, external))
      row.reason = 'closes a prefab loop through'
    if (!row.reason) continue
    const fix =
      row.kind === 'parent'
        ? 'Choose another object in this list as the parent.'
        : row.reason === invalidOverride
          ? `Supply the required fields for "${row.to}".`
          : row.kind === 'override'
            ? 'Use an object path inside the prefab.'
            : 'Choose a prefab that does not contain this instance.'
    problems.push({ file, path: row.field, message: '"' + row.from + '" ' + row.reason + ' "' + row.to + '".', fix })
  }
  return problems
}
