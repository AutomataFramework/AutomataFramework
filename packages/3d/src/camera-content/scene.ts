import {
  field,
  type LinkCheck,
  type Problem,
  type Path,
  type Simulation,
  type SubjectFinder,
} from '@automataframework/core'
import { z } from 'zod'
import { listedPrefabs, resolveScene, type ResolvedScene } from '../scene/resolve.ts'
import type { Scene3D } from '../scene/schema.ts'
import { cameraModes, projectionSchema } from '../camera-settings/fields.ts'
import { conflicting } from './requests.ts'
import { modeOverrides } from '../camera-settings/schema.ts'
import { cameras3D } from './settings.ts'

export const cameraComponent = z
  .strictObject({
    mode: field(cameraModes.optional(), { label: 'Mode' }),
    default: field(z.boolean().default(false), { label: 'Default camera' }),
    priority: field(z.number().default(0), { label: 'Priority', unitless: 'Highest wins' }),
    widen: field(z.number().default(0), { label: 'Widen', unit: 'degree' }),
    rail: field(z.string().min(1).optional(), { label: 'Path' }),
    aim: field(z.enum(['fixed', 'target']).optional(), { label: 'Rail aim' }),
    projection: projectionSchema.optional(),
    settings: modeOverrides.optional(),
  })
  .superRefine(({ mode, rail, settings }, context) => {
    const message = conflicting({ ...(mode && { mode }), rail })
    if (message) context.addIssue({ code: 'custom', path: ['rail'], message })
    if (!settings) return
    try {
      if (!mode) throw Error()
      cameras3D({ format: 4, [mode]: settings })
    } catch {
      context.addIssue({ code: 'custom', path: ['settings'], message: 'Use settings for this camera mode.' })
    }
  })

export type CameraFinder = SubjectFinder & { sceneOf(simulation: Simulation): ResolvedScene | undefined }
export function runningScene(simulation: Simulation) {
  return simulation.plan.subjects.find((one): one is CameraFinder => 'sceneOf' in one)?.sceneOf(simulation)
}
/** Collects camera definitions from resolved scene objects. */
export function sceneCameras({ objects }: ResolvedScene) {
  return objects.flatMap(({ id, components, region }) =>
    components?.camera3D ? [{ id, region, ...cameraComponent.parse(components.camera3D) }] : [],
  )
}
function cameraPath(scene: Scene3D, id: string): Path {
  const parts = id.split('/')
  let objects = scene.objects
  let prefix: Path = []
  while (parts.length) {
    const name = parts.shift()
    const index = objects.findIndex((item) => item.id === name)
    const item = objects[index]
    const path = [...prefix, 'objects', index]
    if (!parts.length || !item?.prefab) return path
    const nested = parts.join('/')
    if (item.overrides?.[nested]?.components?.camera3D) return [...path, 'overrides', nested]
    const prefab = scene.prefabs?.[item.prefab]
    if (!prefab) return [...path, 'prefab']
    objects = prefab.objects
    prefix = ['prefabs', item.prefab]
  }
  return prefix
}
const located = Symbol('camera lines')
/** Checks camera references in a 3D scene. */
export const cameraCheck: LinkCheck = {
  kind: 'scene3D',
  locate(file, lineOf) {
    Object.defineProperty(file, located, { value: lineOf, configurable: true })
  },
  problems(content) {
    const problems: Problem[] = []
    const prefabs = Object.fromEntries(listedPrefabs(content))
    const paths = new Set(content.manifest.content.filter((entry) => entry.kind === 'path3D').map((entry) => entry.id))
    for (const { kind, id, path: file } of content.manifest.content) {
      if (kind !== 'scene3D') continue
      const scene = content.files[id] as Scene3D & { [located]?: Parameters<LinkCheck['locate']>[1] }
      if (!scene) continue
      let resolved
      try {
        resolved = resolveScene(scene, undefined, prefabs)
      } catch {
        continue
      }
      const cameras = sceneCameras(resolved)
      const first = cameras.find((camera) => camera.default)
      for (const camera of cameras) {
        const path = cameraPath(scene, camera.id)
        function report(key: string, message: string, fix: string) {
          const line = scene[located]?.([...path, 'components', 'camera3D', key]) ?? 1
          problems.push({ file, line, message: '"' + camera.id + '" ' + message, fix })
        }
        if (camera.rail && !paths.has(camera.rail)) report('rail', 'names a missing path.', 'Name an existing path3D.')
        if (camera.mode === 'rail' && !camera.rail) report('mode', 'needs a rail.', 'Name a path3D in rail.')
        if (camera.default && !camera.mode) report('default', 'has no camera mode.', 'Choose a mode.')
        if (camera.default && first !== camera)
          report('default', 'is a second default camera.', 'Keep just one default camera.')
        if (!first && camera === cameras.find((item) => item.mode))
          report('mode', 'has no default camera in its scene.', 'Set default to true on one camera.')
      }
    }
    return problems
  },
}
