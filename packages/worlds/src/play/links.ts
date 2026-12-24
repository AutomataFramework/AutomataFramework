import type { Scene3D, SceneObject3D } from '@automataframework/3d/scene'
import type { LinkCheck, Problem } from '@automataframework/core'
import type { PlacesFile } from '@automataframework/extensions/levels'
import type { GoalsFile } from '@automataframework/extensions/goals'
import type { Area3D } from './area.ts'

const locations = Symbol('locations')
function* group(items: SceneObject3D[], prefix: string[]) {
  for (const [index, item] of items.entries()) {
    const path = [...prefix, 'objects', index]
    yield { item, path }
    for (const [key, change] of Object.entries(item.overrides ?? {}))
      yield { item: change, path: [...path, 'overrides', key] }
  }
}
function* objects(scene: Scene3D) {
  yield* group(scene.objects, [])
  for (const [key, prefab] of Object.entries(scene.prefabs ?? {})) yield* group(prefab.objects, ['prefabs', key])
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
    for (const { kind, id } of manifest.content) {
      if (kind === 'places' && files[id]) rooms.set(id, files[id] as PlacesFile)
      if (kind === 'goals' && files[id]) for (const goal of (files[id] as GoalsFile).goals) goals.add(goal.id)
    }
    for (const { kind, id, path: file } of manifest.content) {
      if ((kind !== 'scene3D' && kind !== 'prefab3D') || !files[id]) continue
      const scene = files[id] as Scene3D
      for (const { item, path } of objects(scene)) {
        const area = item.components?.area3D as Area3D | undefined
        if (!area) continue
        const report = (field: string, message: string, fix: string) => {
          problems.push({
            file,
            line:
              (scene as { [locations]?: Parameters<LinkCheck['locate']>[1] })[locations]?.([
                ...path,
                'components',
                'area3D',
                field,
              ]) ?? 1,
            message,
            fix,
          })
        }
        if ('id' in item && !('region' in item && item.region))
          report('kind', 'An area needs a region.', 'Add a box or sphere region.')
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
