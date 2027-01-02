import { join } from 'node:path'
import { projectScene } from '../../asset-scene/scene.ts'
import { readMaterials, type PlanSource } from '../../plan-check/files.ts'
import { sceneStrokes } from '../paint/scene.ts'
import { sceneProbes } from './trace.ts'

export function lightMaterials(cwd: string, required: boolean, existing: PlanSource['materials'] = {}) {
  return required ? readMaterials(join(cwd, 'public')) : existing
}

export function sceneLighting(cwd: string, plan: string, tintedShadows = false) {
  const source = projectScene(cwd, plan)
  const reflectionProbes = sceneProbes(cwd, plan, source)
  const materials = lightMaterials(cwd, reflectionProbes.length > 0 || tintedShadows)
  const paintedLight = source && sceneStrokes(cwd, plan, source)
  return { materials, reflectionProbes, paintedLight }
}
