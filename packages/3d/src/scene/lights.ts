import type { ContentPath, ContentProblem, ProjectView } from '@automataframework/core'
import { lightProblems, lightSchema3D, type Light3D } from '../materials/light.ts'
import { overrideTarget, projectPrefabs } from '../prefabs/links.ts'
import type { ObjectGroup3D } from '../prefabs/objects.ts'
import { patch } from '../prefabs/patch.ts'

export function checkLights(
  scene: ObjectGroup3D & { kind: string; id: string; prefabs?: Record<string, ObjectGroup3D> | undefined },
  project: ProjectView,
) {
  const file = project.find(scene.kind, scene.id) ?? 'content/' + scene.id + '.json'
  const problems: ContentProblem[] = []
  const groups = new Map(Object.entries(scene.prefabs ?? {}))
  const external = projectPrefabs(project)
  function group(collection: ObjectGroup3D, path: ContentPath) {
    for (const [index, item] of collection.objects.entries()) {
      const base = [...path, 'objects', index]
      const light = item.components?.light3D as Light3D | undefined
      if (light) problems.push(...lightProblems(file, [...base, 'components', 'light3D'], light))
      for (const [key, change] of Object.entries(item.overrides ?? {})) {
        if (!change.components?.light3D) continue
        const source = overrideTarget(groups, external, item.prefab, key)
        if (!source) continue
        const result = lightSchema3D.safeParse(patch(source.components?.light3D, change.components.light3D))
        if (result.success)
          problems.push(...lightProblems(file, [...base, 'overrides', key, 'components', 'light3D'], result.data))
      }
    }
  }
  group(scene, [])
  for (const [key, prefab] of groups) group(prefab, ['prefabs', key])
  return problems
}
