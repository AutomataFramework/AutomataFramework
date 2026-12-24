import { resolveScene3D, type Prefab3D, type Scene3D, type SceneObject3D } from '@automataframework/3d/scene'
import type { LinkCheck, Problem } from '@automataframework/core'
import type { PlacesFile } from '@automataframework/extensions/levels'
import type { GoalsFile } from '@automataframework/extensions/goals'
import type { Area3D } from './area.ts'

const locations = Symbol('locations')
type Prefabs = Record<string, Prefab3D>
function resolvedObjects(scene: Scene3D, prefabs: Prefabs) {
  try {
    const resolved = resolveScene3D(scene, undefined, prefabs)
    return new Map(resolved.objects.map((item) => [item.id, item]))
  } catch {
    // The prefab checker reports unresolved paths and cycles.
    return new Map<string, SceneObject3D>()
  }
}

function* group(scene: Scene3D, prefabs: Prefabs, prefix: string[]) {
  let resolved: Map<string, SceneObject3D> | undefined
  for (const [index, item] of scene.objects.entries()) {
    const path = [...prefix, 'objects', index]
    yield { item, path, fields: item.components?.area3D }
    for (const [key, change] of Object.entries(item.overrides ?? {})) {
      const fields = change.components?.area3D
      if (!fields) continue
      resolved ??= resolvedObjects(scene, prefabs)
      const target = resolved.get(item.id + '/' + key)
      if (target) yield { item: target, path: [...path, 'overrides', key], fields }
    }
  }
}
function* objects(scene: Scene3D, prefabs: Prefabs) {
  yield* group(scene, prefabs, [])
  for (const [key, prefab] of Object.entries(scene.prefabs ?? {}))
    yield* group({ ...scene, objects: prefab.objects }, prefabs, ['prefabs', key])
}
export const areaLinks3D: LinkCheck = {
  kind: 'scene3D',
  locate(file, lineOf) {
    Object.defineProperty(file, locations, { value: lineOf, configurable: true })
  },
  problems({ manifest, files }) {
    const problems: Problem[] = []
    const rooms = new Map<string, PlacesFile>()
    const goals = new Set<string>()
    const prefabs = new Map<string, Prefab3D>()
    for (const { kind, id } of manifest.content) {
      if (kind === 'prefab3D') {
        const target = files[id] as Prefab3D | undefined
        if (Array.isArray(target?.objects)) prefabs.set(id, target)
      }
      if (kind === 'places' && files[id]) rooms.set(id, files[id] as PlacesFile)
      if (kind === 'goals' && files[id]) for (const goal of (files[id] as GoalsFile).goals) goals.add(goal.id)
    }
    const prefabFiles = Object.fromEntries(prefabs)
    for (const { kind, id, path: file } of manifest.content) {
      if ((kind !== 'scene3D' && kind !== 'prefab3D') || !files[id]) continue
      const source = files[id] as Scene3D | Prefab3D
      if (!Array.isArray(source.objects)) continue
      const scene: Scene3D = source.kind === 'scene3D' ? source : { ...source, kind: 'scene3D', format: 2 }
      for (const { item, path, fields } of objects(scene, prefabFiles)) {
        const area = item.components?.area3D as Area3D | undefined
        if (!area || !fields) continue
        const report = (field: string, message: string, fix: string) => {
          // The source checks inherited fields once. A new destination can invalidate an inherited arrival.
          if (field === 'arrive' && !Object.hasOwn(fields, field)) field = 'to'
          if (!Object.hasOwn(fields, field)) return
          problems.push({
            file,
            line:
              (source as { [locations]?: Parameters<LinkCheck['locate']>[1] })[locations]?.([
                ...path,
                'components',
                'area3D',
                field,
              ]) ?? 1,
            message,
            fix,
          })
        }
        if (!item.region) report('kind', 'An area needs a region.', 'Add a box or sphere region.')
        const need = (name: string) => {
          if (!manifest.extensions.includes(name))
            report('kind', `The ${area.kind} area needs "${name}".`, `Add "${name}" to "extensions" in automata.json.`)
        }
        if (['danger', 'death', 'checkpoint'].includes(area.kind)) need('life')
        if (area.kind === 'checkpoint' || area.kind === 'door') need('levels')
        if (area.kind === 'door') {
          const room = rooms.get(area.to)
          if (!room) report('to', `Missing level "${area.to}".`, 'Name a listed places file.')
          else if (!room.doors.some((door) => door.id === area.arrive))
            report('arrive', `Missing door "${area.arrive}" in "${area.to}".`, 'Name a door in that level.')
        }
        if (area.kind === 'win' || area.kind === 'final') {
          need('goals')
          if (!goals.has(area.goal)) report('goal', `Missing goal "${area.goal}".`, 'Name a listed goal.')
        }
      }
    }
    return problems
  },
}
