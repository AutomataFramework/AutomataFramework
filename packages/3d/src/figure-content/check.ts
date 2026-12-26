import type { Content, LinkCheck, Path, Problem } from '@automataframework/core'
import { boneNames3D } from '../rig/names.ts'
import type { FigureFile3D } from './schema.ts'
import { readFigure3D } from './read.ts'
import { readGlb3D, type Model3D } from '../models/model.ts'
import { readSplats3D } from '../models/splats.ts'
import { remapJoints3D } from '../rig/rig.ts'

type Row = { from: string; field: Path; to: string; kind: 'model3D'; line: number }
function references(file: FigureFile3D, lineOf: (field: Path) => number) {
  const rows: Row[] = []
  function add(to: string, field: Path) {
    rows.push({ from: file.id, field, to, kind: 'model3D', line: lineOf(field) })
  }
  add(file.model, ['model'])
  for (const [index, clip] of (file.clips ?? []).entries()) if (clip.model) add(clip.model, ['clips', index, 'model'])
  return rows
}
const located = Symbol('located')
export const figureCheck3D: LinkCheck = {
  kind: 'figure3D',
  locate(file, lineOf) {
    Object.defineProperty(file, located, { value: references(file as FigureFile3D, lineOf), configurable: true })
  },
  problems({ manifest, files }) {
    const problems: Problem[] = []
    for (const entry of manifest.content) {
      if (entry.kind !== 'figure3D') continue
      const file = files[entry.id] as FigureFile3D
      if (!file) continue
      for (const { from, to, kind, line } of (file as { [located]?: Row[] })[located] ?? references(file, () => 1)) {
        if (!manifest.assets.some((asset) => asset.id === to && asset.kind === kind))
          problems.push({
            file: entry.path,
            line,
            message: `Figure "${from}" uses "${to}", which is not a ${kind} asset.`,
            fix: `List "${to}" as a ${kind} asset in automata.json.`,
          })
      }
    }
    return problems
  },
}

export function figureModelProblems3D({
  manifest,
  files,
  readModelBytes,
}: Content & { readModelBytes: (path: string) => Uint8Array | undefined }): Problem[] {
  const problems: Problem[] = []
  const paths = Object.fromEntries(
    manifest.assets.filter((asset) => asset.kind === 'model3D').map((asset) => [asset.id, asset.path]),
  )
  const failed = new Set<string>()
  const models: Record<string, Model3D> = Object.create(null)
  for (const entry of manifest.content) {
    if (entry.kind !== 'figure3D') continue
    const file = files[entry.id] as FigureFile3D
    if (!file) continue
    const rows = references(file, () => 1)
    for (const { to } of rows) {
      if (models[to] || failed.has(to) || !Object.hasOwn(paths, to)) continue
      const path = paths[to]!
      const bytes = readModelBytes(path)
      if (!bytes) continue
      const result = readGlb3D(path, bytes)
      if (result.ok) models[to] = result.value
      else {
        failed.add(to)
        problems.push(...result.problems)
      }
    }
    if (rows.some((row) => !models[row.to])) continue
    const figure = readFigure3D(file, models, paths, entry.path)
    if (!figure.ok) {
      problems.push(...figure.problems)
      continue
    }
    if (file.surface !== 'splat') continue
    const path = paths[file.model]!.replace(/\.glb$/, '.splat.glb')
    const bytes = readModelBytes(path)
    if (!bytes) continue
    const baked = readSplats3D(path, bytes)
    if (!baked.ok) {
      problems.push(...baked.problems)
      continue
    }
    const mapping = remapJoints3D(figure.value.rig, baked.value, path, boneNames3D(file.rig.names, file.rig.joints))
    if (!mapping.ok) problems.push(...mapping.problems)
  }
  return problems
}
