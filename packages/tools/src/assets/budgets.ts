import { modelBudgets, type AssetSettings, type Problem } from '@automataframework/core'
import type { glbPictures } from '@automataframework/art'
import type { ExportSettings } from '../lib/export-settings.ts'
import type { ExportLimits, ExportTarget } from '../lib/tool-module.ts'

const megabyte = 1_000_000
const classes = modelBudgets()
type Model = ReturnType<typeof glbPictures>['model']
export function measureModel(model: Model) {
  let triangles = 0,
    splats = 0,
    geometry = 0
  const accessors = model.accessors ?? []
  const used = new Set<number>()
  for (const part of (model.meshes ?? []).flatMap((mesh) => mesh.primitives)) {
    const count = accessors[part.indices ?? part.attributes['POSITION']!]?.count ?? 0
    if (part.extensions?.['KHR_gaussian_splatting']) splats += count
    else if ((part.mode ?? 4) === 4) triangles += count / 3
    for (const index of Object.values(part.attributes)) used.add(index)
    if (part.indices !== undefined) used.add(part.indices)
  }
  for (const index of used) {
    const item = accessors[index]!
    const components = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 } as Record<string, number>)[item.type]!
    geometry += item.count * components * (item.componentType <= 5121 ? 1 : item.componentType <= 5123 ? 2 : 4)
  }
  return { triangles, splats, geometry }
}

export function targetLimits(target: ExportTarget, settings?: ExportSettings): ExportLimits {
  const limits = { ...target.limits }
  const selected = settings?.targets[target.id]?.limits
  if (selected)
    for (const key of Object.keys(selected) as (keyof typeof selected)[]) {
      limits[key] = Math.min(limits[key] ?? Infinity, selected[key]!)
    }
  return limits
}

type Usage = { triangles: number; splats: number; geometry: number; texture: number; bytes: number }
const reduce = {
  triangles: 'Simplify the mesh.',
  splats: 'Bake fewer splats.',
  texture: 'Reduce the texture dimensions.',
  gpu: 'Reduce the mesh or texture resolution.',
  bytes: 'Compress or split the asset.',
}
export function budgetProblems(
  file: string,
  id: string,
  usage: Usage,
  settings: AssetSettings | undefined,
  targets: readonly Pick<ExportTarget, 'id' | 'limits'>[],
) {
  const problems: Problem[] = []
  const name = settings?.class
  const model =
    name && Object.hasOwn(classes.targets, name) ? classes.limits(name as keyof typeof classes.targets) : undefined
  const own = settings?.budget
  const measures = { ...usage, gpu: usage.geometry + usage.texture }
  for (const key of Object.keys(reduce) as (keyof typeof reduce)[]) {
    let limit = Infinity,
      source = ''
    function consider(value: number | undefined, from: string) {
      if (value !== undefined && value < limit) {
        limit = value
        source = from
      }
    }
    if (key === 'triangles') consider(name === 'figure' ? classes.figureTriangles : model?.lod0, 'class ' + name)
    if (key === 'texture') consider(model?.textureBytes, 'class ' + name)
    const field = key === 'texture' ? 'textureMegabytes' : key === 'gpu' ? 'gpuMegabytes' : key
    const factor = key === 'gpu' || key === 'texture' ? megabyte : 1
    if (own?.[field] !== undefined) consider(own[field] * factor, 'content/assets/' + id + '.meta.json')
    for (const target of targets) {
      const value = field === 'bytes' ? target.limits.fileMegabytes : target.limits[field]
      if (value !== undefined) consider(value * (key === 'bytes' ? megabyte : factor), 'target ' + target.id)
    }
    const actual = measures[key]
    const unit = key === 'texture' ? 'texture bytes' : key === 'gpu' ? 'GPU bytes' : key
    if (actual > limit)
      problems.push({
        file,
        line: 1,
        message: id + ' uses ' + actual + ' ' + unit + '. The limit is ' + limit + ' (' + source + ').',
        fix: reduce[key],
      })
  }
  return problems
}
