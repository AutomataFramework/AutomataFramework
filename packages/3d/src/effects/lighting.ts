import { materialComponent } from '../materials/material.ts'
import { z as zod } from 'zod'
import { type Path, type Vector3D, field } from '@automataframework/core'
import type { EffectSettings } from './settings.ts'
import type { ResolvedScene } from '../scene/resolve.ts'
import type { Scene3D, Prefab, SceneObject } from '../scene/schema.ts'
import type { Matrix4 } from '../geometry/matrix.ts'

const name = zod.string().regex(/^[a-z][a-z0-9-]*$/)
/** Defines component schemas for scene lighting effects. */
export const effectComponents = {
  lightArea3D: zod.strictObject({
    lighting: field(name, { label: 'Lighting' }),
    priority: field(zod.number().optional(), { label: 'Priority', unitless: 'The highest one wins' }),
  }),
  lamp3D: zod.strictObject({
    lamp: field(name, { label: 'Lamp' }),
    on: field(zod.boolean().optional(), { label: 'On' }),
  }),
  material3D: materialComponent,
}
export type EffectComponents3D = {
  [Key in keyof typeof effectComponents]?: zod.infer<(typeof effectComponents)[Key]>
}
/** Associates a scene region with a lighting preset and priority. */
export type LightArea = {
  path: string
  priority: number
  name: string
  lighting: EffectSettings['lightings'][string]
  region: NonNullable<SceneObject['region']>
  world: Matrix4
}
/** Collects lighting regions and lamps for a scene. */
export type SceneLighting = {
  areas: LightArea[]
  lamps: {
    path: string
    name: string
    lamp: EffectSettings['lamps'][string]
    on: boolean
    position3D: Vector3D
    direction3D: Vector3D
  }[]
}
/**
 * Resolves the lighting regions and lamps in a scene.
 * @param resolved - Resolved scene to inspect.
 * @param settings - Named effect presets.
 */
export function sceneLighting3D(resolved: ResolvedScene, settings: EffectSettings): SceneLighting {
  const areas: LightArea[] = []
  const lamps: SceneLighting['lamps'] = []
  for (const { id: path, world, region, components } of resolved.objects) {
    const { lightArea3D: area, lamp3D: source } = (components ?? {}) as EffectComponents3D
    if (area && region && Object.hasOwn(settings.lightings, area.lighting)) {
      areas.push({
        path,
        world,
        region,
        priority: area.priority ?? 0,
        name: area.lighting,
        lighting: settings.lightings[area.lighting]!,
      })
    }
    if (source && Object.hasOwn(settings.lamps, source.lamp)) {
      const x = -world[8]!,
        y = -world[9]!,
        z = -world[10]!
      const length = Math.sqrt(x * x + y * y + z * z)
      lamps.push({
        path,
        name: source.lamp,
        lamp: settings.lamps[source.lamp]!,
        on: source.on ?? true,
        position3D: { x: world[12]!, y: world[13]!, z: world[14]! },
        direction3D: { x: x / length + 0, y: y / length + 0, z: z / length + 0 },
      })
    }
  }
  return { areas: areas.toSorted(byPath), lamps: lamps.toSorted(byPath) }
}

// Patching creates new objects. Follow the instance path to the file that supplied the named field.
export function componentSource(
  scene: Scene3D,
  files: Readonly<Record<string, Prefab>>,
  id: string,
  key: string,
  property: string,
) {
  const parts = id.split('/')
  let source: Scene3D | Prefab = scene
  let list = scene.objects
  let base: Path = []
  for (const [index, part] of parts.entries()) {
    const at = list.findIndex((item) => item.id === part)
    const item = list[at]!
    const path = [...base, 'objects', at]
    if (!item.prefab || index === parts.length - 1) return { source, path }
    const target = parts.slice(index + 1).join('/')
    const change = item.overrides?.[target]?.components?.[key]
    if (change && Object.hasOwn(change, property)) return { source, path: [...path, 'overrides', target] }
    const group: { objects: SceneObject[] } | undefined =
      source.kind === 'scene3D' && source.prefabs && Object.hasOwn(source.prefabs, item.prefab)
        ? source.prefabs[item.prefab]
        : undefined
    if (group) {
      list = group.objects
      base = ['prefabs', item.prefab]
    } else {
      source = files[item.prefab]!
      list = source.objects
      base = []
    }
  }
  throw Error('Missing scene object ' + id)
}

const byPath = (left: { path: string }, right: { path: string }) =>
  left.path < right.path ? -1 : left.path > right.path ? 1 : 0
