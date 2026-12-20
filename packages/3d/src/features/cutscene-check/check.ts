import type { LinkCheck, Path, Problem } from '@automataframework/core'
import type { Scene3D } from '../scene-schema/schema.ts'
import { sceneCameras3D, sceneRails3D } from '../camera-scene/targets.ts'

type Step = { type: string; name?: string; params?: Record<string, unknown>; steps?: Step[] }
type Resolve = (scene: Scene3D) => Parameters<typeof sceneCameras3D>[0]

function distance(name: string, option: string) {
  let row = Array.from({ length: option.length + 1 }, (_, index) => index)
  for (const letter of name) {
    const next = [row[0]! + 1]
    for (let index = 0; index < option.length; index++)
      next.push(Math.min(next[index]! + 1, row[index + 1]! + 1, row[index]! + Number(letter !== option[index])))
    row = next
  }
  return row[option.length]!
}

export function makeCutsceneLinks3D(resolve: Resolve): LinkCheck {
  const lines = new WeakMap<object, Parameters<LinkCheck['locate']>[1]>()
  return {
    kind: 'sequence',
    locate(file, lineOf) {
      lines.set(file, lineOf)
    },
    problems({ manifest, files }) {
      const problems: Problem[] = []
      const names = { rail: new Set<string>(), camera: new Set<string>(), object: new Set<string>() }
      const scenes = manifest.content.filter((entry) => entry.kind === 'scene3D')
      for (const { id } of scenes) {
        if (!files[id]) continue
        let resolved
        try {
          resolved = resolve(files[id] as Scene3D)
        } catch {
          continue
        }
        for (const item of resolved.objects) names.object.add(item.id)
        for (const item of sceneRails3D(resolved)) names.rail.add(item.id)
        for (const item of sceneCameras3D(resolved)) if (item.mode) names.camera.add(item.id)
      }
      for (const { id, kind, path: file } of manifest.content) {
        if (kind !== 'sequence' || !files[id]) continue
        const sequence = files[id] as { steps: Step[] }
        function report(path: Path, message: string, fix: string) {
          problems.push({ file, line: lines.get(sequence)?.(path) ?? 1, message, fix })
        }
        sequence.steps.forEach((step, index) => {
          const together = step.type === 'together'
          let found = false
          const steps = together ? step.steps! : [step]
          steps.forEach(({ type, name, params }, branch) => {
            if (type !== 'call' || !name?.startsWith('camera.')) return
            const path: Path = together ? ['steps', index, 'steps', branch] : ['steps', index]
            if (found)
              report([...path, 'name'], 'Two camera steps run together.', 'Put the camera steps one after the other.')
            found = true
            if (!scenes.length) return
            for (const field of ['rail', 'camera', 'object'] as const) {
              const value = params?.[field]
              const options = names[field]
              if (typeof value !== 'string' || options.has(value)) continue
              const nearest = [...options]
                .map((option) => ({ option, score: distance(value, option) }))
                .toSorted((one, two) => one.score - two.score)[0]
              const fix = nearest ? `Did you mean "${nearest.option}"?` : `Add the ${field} to a listed scene.`
              report([...path, 'params', field], `The ${field} "${value}" is missing from the listed scenes.`, fix)
            }
          })
        })
      }
      return problems
    },
  }
}
