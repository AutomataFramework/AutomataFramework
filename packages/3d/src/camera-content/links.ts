import { closeName, type LinkCheck, type Path, type Problem } from '@automataframework/core'
import { resolveScene, listedPrefabs } from '../scene/resolve.ts'
import type { Scene3D } from '../scene/schema.ts'
import { sceneCameras } from './scene.ts'

type Step = {
  type: string
  steps?: Step[]
  then?: Step[]
  else?: Step[]
  lanes?: { steps: Step[] }[]
  shot?: { shot?: { object?: string }; camera?: string; rail?: { id: string } }
}
function* shots(steps: Step[], base: Path): Generator<{ path: Path; shot: NonNullable<Step['shot']> }> {
  for (const [index, step] of steps.entries()) {
    const path = [...base, index]
    if (step.type === 'camera3D' && step.shot) yield { path: [...path, 'shot'], shot: step.shot }
    if (step.type === 'block') yield* shots(step.steps!, [...path, 'steps'])
    if (step.type === 'if')
      for (const side of ['then', 'else'] as const) yield* shots(step[side] ?? [], [...path, side])
    for (const [lane, row] of (step.lanes ?? []).entries()) yield* shots(row.steps, [...path, 'lanes', lane, 'steps'])
  }
}
const located = Symbol('shot lines')
/** Checks references from cutscene sequences. */
export const cutsceneCheck: LinkCheck = {
  kind: 'sequence',
  locate(file, lineOf) {
    Object.defineProperty(file, located, { value: lineOf, configurable: true })
  },
  problems(content) {
    const problems: Problem[] = []
    const names = { camera: new Set<string>(), object: new Set<string>(), rail: new Set<string>() }
    const prefabs = Object.fromEntries(listedPrefabs(content))
    const scenes = content.manifest.content.filter((row) => row.kind === 'scene3D')
    for (const { id, kind } of content.manifest.content) if (kind === 'path3D') names.rail.add(id)
    for (const { id } of scenes) {
      if (!content.files[id]) continue
      try {
        const scene = resolveScene(content.files[id] as Scene3D, undefined, prefabs)
        for (const item of scene.objects) names.object.add(item.id)
        for (const item of sceneCameras(scene)) if (item.mode) names.camera.add(item.id)
      } catch {
        continue
      }
    }
    for (const { id, kind, path: file } of content.manifest.content) {
      if (kind !== 'sequence' || !content.files[id]) continue
      const sequence = content.files[id] as { steps: Step[]; [located]?: Parameters<LinkCheck['locate']>[1] }
      for (const { path, shot } of shots(sequence.steps, ['steps'])) {
        function check(key: keyof typeof names, value: string | undefined, field: Path) {
          if (!value || names[key].has(value)) return
          const suggestion = closeName(value, [...names[key]])
          problems.push({
            file,
            line: sequence[located]?.([...path, ...field]) ?? 1,
            message: 'The ' + key + ' "' + value + '" is missing from the listed scenes.',
            fix: suggestion ? 'Did you mean "' + suggestion + '"?' : 'Add the ' + key + ' to the game.',
          })
        }
        if (scenes.length) {
          check('camera', shot.camera, ['camera'])
          check('object', shot.shot?.object, ['shot', 'object'])
        }
        check('rail', shot.rail?.id, ['rail', 'id'])
      }
    }
    return problems
  },
}
