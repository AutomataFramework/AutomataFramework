import type { ContentPath, ContentProblem, ProjectView } from '@automataframework/core'
import { lightProblems, type Light3D } from '../materials/light.ts'

type Item = { components?: Record<string, unknown> | undefined; overrides?: Record<string, Item> | undefined }
type Group = { objects: Item[] }

export function checkLights(
  scene: Group & { id: string; prefabs?: Record<string, Group> | undefined },
  project: ProjectView,
) {
  const file = project.find('scene3D', scene.id) ?? 'content/' + scene.id + '.json'
  const problems: ContentProblem[] = []
  function visit(item: Item, path: ContentPath) {
    const light = item.components?.light3D as Light3D | undefined
    if (light) problems.push(...lightProblems(file, [...path, 'components', 'light3D'], light))
    for (const [key, change] of Object.entries(item.overrides ?? {})) visit(change, [...path, 'overrides', key])
  }
  function group(collection: Group, path: ContentPath) {
    for (const [index, item] of collection.objects.entries()) visit(item, [...path, 'objects', index])
  }
  group(scene, [])
  for (const [key, prefab] of Object.entries(scene.prefabs ?? {})) group(prefab, ['prefabs', key])
  return problems
}
