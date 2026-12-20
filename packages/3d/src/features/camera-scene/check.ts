import type { LinkCheck, Path, Problem } from '@automataframework/core'
import type { Scene3D } from '../scene-schema/schema.ts'
import { resolveScene3D } from '../scene-resolve/resolve.ts'
import { sceneCameras3D, sceneRails3D } from './targets.ts'

function cameraPath(scene: Scene3D, id: string): Path {
  let objects = scene.objects
  const parts = id.split('/')
  let prefix: Path = []
  while (parts.length) {
    const name = parts.shift()
    const index = objects.findIndex((item) => item.id === name)
    const item = objects[index]!
    const path = [...prefix, 'objects', index]
    if (!parts.length) return path
    const rest = parts.join('/')
    if (item.overrides?.[rest]?.components) return [...path, 'overrides', rest]
    const prefab = item.prefab!
    objects = scene.prefabs![prefab]!.objects
    prefix = ['prefabs', prefab]
  }
  return prefix
}

function cameraLinks(): LinkCheck {
  const lines = new WeakMap<object, Parameters<LinkCheck['locate']>[1]>()
  return {
    kind: 'scene3D',
    locate(file, lineOf) {
      lines.set(file, lineOf)
    },
    problems({ manifest, files }) {
      const problems: Problem[] = []
      for (const { id, kind, path: file } of manifest.content) {
        const scene = files[id] as Scene3D
        if (kind !== 'scene3D' || !scene) continue
        let resolved
        try {
          resolved = resolveScene3D(scene)
        } catch {
          continue
        }
        const rails = new Set(sceneRails3D(resolved).map((rail) => rail.id))
        const cameras = sceneCameras3D(resolved)
        const missingDefault = cameras.some((camera) => camera.default)
          ? undefined
          : cameras.find((camera) => camera.mode)
        let found = false
        for (const camera of cameras) {
          function report(field: string, message: string, fix: string) {
            const line = lines.get(scene)?.([...cameraPath(scene, camera.id), 'components', 'camera3D', field]) ?? 1
            problems.push({ file, line, message: '"' + camera.id + '" ' + message, fix })
          }
          if (camera.rail && !rails.has(camera.rail))
            report('rail', 'names a missing rail.', 'Name an object with rail3D.')
          if (camera.mode === 'rail' && !camera.rail)
            report('mode', 'needs a rail.', 'Add a rail naming an object with rail3D.')
          if (camera.default) {
            if (!camera.mode) report('default', 'has no camera mode.', 'Choose shoulder, orbit or rail.')
            if (found) report('default', 'is a second default camera.', 'Keep just one default camera.')
            found = true
          }
          if (camera === missingDefault)
            report('mode', 'has no default camera in its scene.', 'Set default to true on one camera.')
        }
      }
      return problems
    },
  }
}
export const cameraCheck3D = cameraLinks()
