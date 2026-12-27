import { type ContentKind, type DeepReadonly, type Vector3D, closestNames } from '@automataframework/core'
import { type ResolvedScene, resolveScene } from '../scene/resolve.ts'
import { cameraComponents } from '../cameras/targets.ts'
import { type Prefab, type Scene3D, sceneKind3D } from '../scene/schema.ts'

/** A file that says which things a 3D place holds, and where they stand. */
export const scene3D: ContentKind<Scene3D> = sceneKind3D({ components: cameraComponents })

type Object3D = ResolvedScene['objects'][number]

/** The thing with this path, or the only one whose path ends in this name. */
export function findObject3D({ objects }: ResolvedScene, name: string): Object3D | undefined {
  const exact = objects.find((object) => object.id === name)
  if (exact) return exact
  const inside = objects.filter((object) => object.id.endsWith('/' + name))
  if (inside.length > 1)
    throw Error(`The scene has ${inside.length} things called "${name}". Use a path such as "${inside[0]!.id}".`)
  return inside[0]
}

export function objectOf3D(id: string, scene: ResolvedScene, name: string): Object3D {
  const found = findObject3D(scene, name)
  if (found) return found
  const known = scene.objects.map((object) => object.id)
  throw Error(`The scene "${id}" has nothing called "${name}".` + closestNames(name, known))
}

/** Where it stands in the scene. A thing with a parent says in its own fields only where it is from there. */
export function worldPlace3D({ parent, position3D, world }: Object3D): Vector3D {
  return parent ? { x: world[12]!, y: world[13]!, z: world[14]! } : { ...position3D }
}

/** Find an object's world position by path or unique name, suggesting nearby names on failure.
 * @param scene - Loaded 3D scene.
 * @param path - Object path or unambiguous name.
 * @param prefabs - Prefab definitions referenced by the scene.
 * @example `placeOf3D(scene, 'door')`
 */
export function placeOf3D(
  scene: DeepReadonly<Scene3D>,
  path: string,
  prefabs?: DeepReadonly<Record<string, Prefab>>,
): Vector3D {
  return worldPlace3D(
    objectOf3D(scene.id, resolveScene(scene as Scene3D, undefined, prefabs as Record<string, Prefab>), path),
  )
}
