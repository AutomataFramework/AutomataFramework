import type { AnimationFile3D, Content, LinkCheck, Path, Problem } from '@automataframework/core'
import { boneNames } from '../rig/names.ts'
import type { FigureFile } from './schema.ts'
import { readFigure } from './read.ts'
import { readGlb, type Model } from '../models/model.ts'
import { readSplats } from '../models/splats.ts'
import { remapJoints } from '../rig/rig.ts'

type Row = { from: string; field: Path; to: string; kind: 'model3D'; line: number }
function references(file: FigureFile, lineOf: (field: Path) => number) {
  const rows: Row[] = []
  function add(to: string, field: Path) {
    rows.push({ from: file.id, field, to, kind: 'model3D', line: lineOf(field) })
  }
  add(file.model, ['model'])
  for (const [index, clip] of (file.clips ?? []).entries()) if (clip.model) add(clip.model, ['clips', index, 'model'])
  return rows
}
const located = Symbol('located')
/** Checks references in figure definitions. */
export const figureCheck: LinkCheck = {
  kind: 'figure3D',
  locate(file, lineOf) {
    Object.defineProperty(file, located, { value: references(file as FigureFile, lineOf), configurable: true })
  },
  problems({ manifest, files }) {
    const problems: Problem[] = []
    for (const entry of manifest.content) {
      if (entry.kind !== 'figure3D') continue
      const file = files[entry.id] as FigureFile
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

/** Reports model problems for figures in a content manifest. */
export function figureModelProblems({
  manifest,
  files,
  readModelBytes,
}: Content & { readModelBytes: (path: string) => Uint8Array | undefined }): Problem[] {
  const problems: Problem[] = []
  const paths = Object.fromEntries(
    manifest.assets.filter((asset) => asset.kind === 'model3D').map((asset) => [asset.id, asset.path]),
  )
  const failed = new Set<string>()
  const models: Record<string, Model> = Object.create(null)
  for (const entry of manifest.content) {
    if (entry.kind !== 'figure3D') continue
    const file = files[entry.id] as FigureFile
    if (!file) continue
    const rows = references(file, () => 1)
    for (const { to } of rows) {
      if (models[to] || failed.has(to) || !Object.hasOwn(paths, to)) continue
      const path = paths[to]!
      const bytes = readModelBytes(path)
      if (!bytes) continue
      const result = readGlb(path, bytes)
      if (result.ok) models[to] = result.value
      else {
        failed.add(to)
        problems.push(...result.problems)
      }
    }
    if (rows.some((row) => !models[row.to])) continue
    const figure = readFigure(file, models, paths, entry.path)
    if (!figure.ok) {
      problems.push(...figure.problems)
      continue
    }
    for (const animation of manifest.content) {
      if (animation.kind !== 'animation3D') continue
      const machine = files[animation.id] as AnimationFile3D | undefined
      if (!machine?.modifiers?.length) continue
      const sources = machine.layers.flatMap((layer) =>
        layer.states.flatMap<{ clip: string }>(
          (state) => machine.blendSpaces?.find((space) => space.id === state.clip)?.points ?? [state],
        ),
      )
      if (
        !sources.some(({ clip }) => {
          const source = (files[clip] as { source?: { model: string; clip: string } } | undefined)?.source
          return (
            figure.value.clips.has(clip) ||
            (!!source && (source.model === file.model || figure.value.clips.has(source.clip)))
          )
        })
      )
        continue
      const known = new Set(figure.value.rig.joints.map((joint) => joint.name))
      for (const item of machine.modifiers) {
        const names =
          'joints' in item
            ? item.joints
            : 'joint' in item
              ? [item.joint, ...('source' in item ? [item.source] : [])]
              : 'root' in item
                ? [item.root, item.tip, ...('middle' in item ? [item.middle] : [])]
                : []
        for (const name of names)
          if (!known.has(name))
            problems.push({
              file: animation.path,
              line: 1,
              message: 'Modifier "' + item.id + '" names missing joint "' + name + '" on figure "' + file.id + '".',
              fix: 'Choose a joint from this figure.',
            })
      }
    }
    if (file.surface !== 'splat') continue
    const path = paths[file.model]!.replace(/\.glb$/, '.splat.glb')
    const bytes = readModelBytes(path)
    if (!bytes) continue
    const baked = readSplats(path, bytes)
    if (!baked.ok) {
      problems.push(...baked.problems)
      continue
    }
    const mapping = remapJoints(figure.value.rig, baked.value, path, boneNames(file.rig.names, file.rig.joints))
    if (!mapping.ok) problems.push(...mapping.problems)
  }
  return problems
}
