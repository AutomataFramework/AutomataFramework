import { join } from 'node:path'
import { projectScene } from '../../asset-scene/scene.ts'
import { readMaterials, type PlanSource } from '../../plan-check/files.ts'
import { sceneLighting as sceneOpenings } from '../paint/scene.ts'
import { sceneProbes } from './trace.ts'

export function lightMaterials(cwd: string, required: boolean, existing: PlanSource['materials'] = {}) {
  return required ? readMaterials(join(cwd, 'public')) : existing
}

export function sceneLighting(cwd: string, plan: string, tintedShadows = false) {
  const source = projectScene(cwd, plan)
  const reflectionProbes = sceneProbes(cwd, plan, source)
  const materials = lightMaterials(cwd, reflectionProbes.length > 0 || tintedShadows)
  return { materials, reflectionProbes, ...sceneOpenings(cwd, plan, source) }
}
