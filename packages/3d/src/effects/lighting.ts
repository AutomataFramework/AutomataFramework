import { z as zod } from 'zod'
import { type Path, type Vector3D, field } from '@automataframework/core'
import type { EffectSettings3D } from './settings.ts'
import type { ResolvedScene3D } from '../scene/resolve.ts'
import type { Scene3D, Prefab3D, SceneObject3D } from '../scene/schema.ts'
import type { Matrix4 } from '../geometry/matrix.ts'

const name = zod.string().regex(/^[a-z][a-z0-9-]*$/)
export const effectComponents3D = {
  lightArea3D: zod.strictObject({
    lighting: field(name, { label: 'Lighting' }),
    priority: field(zod.number().optional(), { label: 'Priority', unitless: 'The highest one wins' }),
  }),
  lamp3D: zod.strictObject({
    lamp: field(name, { label: 'Lamp' }),
    on: field(zod.boolean().optional(), { label: 'On' }),
  }),
  material3D: zod.strictObject({
    material: field(name, { label: 'Material' }),
    instanceUniforms: zod
      .record(
        zod.string(),
        field(zod.union([zod.number(), zod.array(zod.number())]), {
          label: 'Instance value',
          unitless: 'Defined by the shader',
        }),
      )
      .optional(),
  }),
}
export type EffectComponents3D = {
  [Key in keyof typeof effectComponents3D]?: zod.infer<(typeof effectComponents3D)[Key]>
}
export type LightArea3D = {
  path: string
  priority: number
  name: string
  lighting: EffectSettings3D['lightings'][string]
  region: NonNullable<SceneObject3D['region']>
  world: Matrix4
}
export type SceneLighting3D = {
  areas: LightArea3D[]
  lamps: {
    path: string
    name: string
    lamp: EffectSettings3D['lamps'][string]
    on: boolean
    position3D: Vector3D
    direction3D: Vector3D
  }[]
}
export function sceneLighting3D(resolved: ResolvedScene3D, settings: EffectSettings3D): SceneLighting3D {
  const areas: LightArea3D[] = []
  const lamps: SceneLighting3D['lamps'] = []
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
  files: Readonly<Record<string, Prefab3D>>,
  id: string,
  key: string,
  property: string,
) {
  const parts = id.split('/')
  let source: Scene3D | Prefab3D = scene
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
    const group: { objects: SceneObject3D[] } | undefined =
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
