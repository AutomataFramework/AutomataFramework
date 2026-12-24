import { z as zod } from 'zod'
import { type Path, type Vector3D, field } from '@automataframework/core'
import type { EffectSettings3D } from './settings.ts'
import type { ResolvedScene3D } from '../scene/resolve.ts'
import type { Scene3D, SceneObject3D } from '../scene/schema.ts'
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
  material3D: zod.strictObject({ material: field(name, { label: 'Material' }) }),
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

export function componentPaths3D(data: Scene3D) {
  const paths = new Map<object, Path>()
  function index(list: Scene3D['objects'], base: Path) {
    for (const [number, item] of list.entries()) {
      const path = [...base, 'objects', number]
      if (item.components) paths.set(item.components, [...path, 'components'])
      for (const [key, change] of Object.entries(item.overrides ?? {}))
        if (change.components) paths.set(change.components, [...path, 'overrides', key, 'components'])
    }
  }
  index(data.objects, [])
  for (const [key, group] of Object.entries(data.prefabs ?? {})) index(group.objects, ['prefabs', key])
  return paths
}

const byPath = (left: { path: string }, right: { path: string }) =>
  left.path < right.path ? -1 : left.path > right.path ? 1 : 0
