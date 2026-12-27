import { navigationObstacle } from './sectors.ts'
import { spriteComponent, sortingLayers } from './sprite.ts'
import {
  type ContentKind,
  sceneFields,
  gameplay3D,
  changeFields,
  contentValue,
  envelope,
  kind,
  withIds,
} from '@automataframework/core'
import { z as zod } from 'zod'
import { materialComponent } from '../materials/material.ts'
import { lightSchema } from '../materials/light.ts'
import { checkLights } from './lights.ts'
import { checkLinks, prefabReferences } from '../prefabs/links.ts'
import { id } from '../prefabs/shapes.ts'
import { objectsOf, type SceneObject, type SceneChange3D } from '../prefabs/objects.ts'
export type { SceneObject, SceneChange3D }

type Options = { components?: Record<string, zod.ZodType> }
function sceneShape(components: Record<string, zod.ZodType>) {
  const objects = objectsOf(components)
  return zod.strictObject({
    ...envelope('scene3D', 2, id),
    sortingLayers,
    prefabs: zod.record(id, zod.strictObject({ objects })).default({}),
    objects,
  })
}
function prefabShape(components: Record<string, zod.ZodType>) {
  return zod.strictObject({ ...envelope('prefab3D', 1, id), objects: objectsOf(components) })
}
/** Describes a 3D scene content file. */
export type Scene3D = zod.input<ReturnType<typeof sceneShape>>
/** Defines reusable scene objects for instancing. */
export type Prefab = zod.input<ReturnType<typeof prefabShape>>

const nameShapes = sceneFields.changeBodies('body3D', changeFields({ shapes: withIds('shape') }))
// Both current file formats can contain Rapier names, even in partial prefab overrides.
const upgradeBodyTypes = sceneFields.changeBodies(
  'body3D',
  changeFields({
    type: (type) => (type === 'fixed' ? 'static' : type === 'dynamic' ? 'rigidbody' : type),
  }),
)

/** The name of the closest thing with an id around a place in the file. */
function nameAround(file: unknown, path: readonly PropertyKey[]) {
  let value = file
  let name = 'Scene'
  for (const key of path) {
    if (!value || typeof value !== 'object') break
    value = Reflect.get(value, key)
    if (value && typeof value === 'object' && 'id' in value && typeof value.id === 'string') name = `"${value.id}"`
  }
  return name
}

/** Where a path goes into the components of an object or of an override. A prefab may be called `components` too. */
const componentsIn = (path: readonly PropertyKey[]) =>
  path.findIndex(
    (step, at) => step === 'components' && (typeof path[at - 1] === 'number' || path[at - 2] === 'overrides'),
  )

function explain(issue: zod.core.$ZodIssue, file: unknown) {
  const { path } = issue
  const name = nameAround(file, path)
  const invalid = (part: PropertyKey, fix: string) => ({
    message: `${name} has an invalid "${String(part)}" field.`,
    fix,
  })
  const at = componentsIn(path)
  // A component's own shape speaks for what is inside it.
  if (issue.code !== 'unrecognized_keys' || (at >= 0 && at < path.length - 1)) {
    const whole = at >= 0 && at === path.length - 1
    const words = whole ? issue.message.replace('expected object', 'expected record') : issue.message
    return invalid(path.at(-1) ?? 'file', words + '.')
  }
  if (at >= 0)
    return issue.keys.map((key) => ({
      path: [...path, key],
      message: `${name} uses a component but nothing in this game reads "${key}".`,
      fix: 'Remove this component.',
    }))
  const key = issue.keys[0]!
  return { path: [...path, key], ...invalid(key, 'Remove the unknown field.') }
}
/**
 * Creates a scene validator with custom components.
 * @param options - Additional scene definitions.
 */
export function sceneKind3D(options: Options = {}): ContentKind<Scene3D> {
  const components = {
    navigationObstacle3D: navigationObstacle,
    ...gameplay3D,
    sprite3D: spriteComponent,
    material3D: materialComponent,
    ...options.components,
    light3D: lightSchema,
  }
  return kind<Scene3D>({
    name: 'scene3D',
    format: 2,
    path: 'content/{id}.json',
    schema: sceneShape(components),
    upgrades: { 1: nameShapes },
    fromLegacy: upgradeBodyTypes,
    moreReferences: prefabReferences,
    check: (file, project) => [...checkLinks(file, project, components), ...checkLights(file, project)],
    explain,
  })
}
/**
 * Creates a prefab validator with custom components.
 * @param options - Additional prefab definitions.
 */
export function prefabKind(options: Options = {}): ContentKind<Prefab> {
  const components = {
    navigationObstacle3D: navigationObstacle,
    ...gameplay3D,
    sprite3D: spriteComponent,
    material3D: materialComponent,
    ...options.components,
    light3D: lightSchema,
  }
  return kind<Prefab>({
    name: 'prefab3D',
    format: 1,
    path: 'content/{id}.json',
    schema: prefabShape(components),
    fromLegacy: upgradeBodyTypes,
    moreReferences: prefabReferences,
    check: (file, project) => [...checkLinks(file, project, components), ...checkLights(file, project)],
    explain,
  })
}
export const sceneKinds = { scene3D: sceneKind3D(), prefab3D: prefabKind() }
/**
 * Reads and validates prefab data.
 * @param data - Prefab content to read.
 */
export function prefab(data: Prefab): Prefab {
  return contentValue(sceneKinds.prefab3D, data)
}
/**
 * Reads and validates scene data.
 * @param data - Scene content to read.
 */
export function scene3D(data: Scene3D): Scene3D {
  return contentValue(sceneKinds.scene3D, data)
}
