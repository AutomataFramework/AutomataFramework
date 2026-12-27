import { automataBase } from '@automataframework/base-figures'
import { bakeDigest } from '@automataframework/3d/bake'
import { contentValue, type Manifest, parseJson, readContent, type Problem } from '@automataframework/core'
import { baseFigureTemplate, defaultTemplate, type BaseFigureTemplate } from '../recipe/template.ts'
import { modelBytes, projectRoot, read, suppliedModel } from '../recipe/files.ts'

/** Pairs base model bytes with a template for shaping. */
export type PreparedFigure = { id: string; bytes: Uint8Array; template?: BaseFigureTemplate }

export class TemplateFileError extends Error {
  readonly problems: Problem[]
  constructor(problems: Problem[]) {
    super(problems[0]!.message)
    this.problems = problems
  }
}

export function projectFigure3D(directory: string, id: string) {
  const root = projectRoot(directory)
  if (!root) return id
  const manifest = JSON.parse(read(root, 'automata.json')) as Manifest
  const entry = manifest.content.find((item) => item.kind === baseFigureTemplate.name && item.id === id)
  if (!entry) return id
  const file = entry.path
  const parsed = parseJson(read(root, file))
  if (!parsed.ok)
    throw new TemplateFileError([{ file, line: parsed.line, message: parsed.message, fix: 'Check the JSON here.' }])
  const checked = readContent(baseFigureTemplate, parsed.value, { file })
  if (!checked.ok)
    throw new TemplateFileError(
      checked.problems.map((problem) => Object.assign(problem, { line: parsed.lineOf(problem.path) })),
    )
  const template = checked.value
  if (template.id !== id) throw Error('The template id does not match "' + id + '" in automata.json.')
  const model = manifest.assets?.find((item) => item.kind === 'model3D' && item.id === template.model)
  if (!model || !model.path.endsWith('.glb')) throw Error('List a model3D GLB for "' + template.model + '".')
  return { id, template, bytes: modelBytes(root, model.path), file, lineOf: parsed.lineOf }
}

export function verified(base: string | PreparedFigure) {
  const id = typeof base === 'string' ? base : base.id
  if (typeof base !== 'string' && base.template) {
    const template = contentValue(baseFigureTemplate, base.template)
    if (template.id !== id) throw Error('The template id does not match the prepared figure.')
    return { template, bytes: base.bytes, baseSha256: bakeDigest(base.bytes) }
  }
  const template = defaultTemplate(id)
  const entry = automataBase.find((item) => item.asset.id === template.model)!
  const file = entry.asset.path
  const { bytes, source } = suppliedModel(file, typeof base === 'string' ? undefined : base.bytes)
  const baseSha256 = bakeDigest(bytes)
  if (
    !source.split('\n').some((line) => line.startsWith('| ' + file + ' | ') && line.endsWith(' | ' + baseSha256 + ' |'))
  )
    throw new Error(file + ' does not match the published base figure.')
  return { template, bytes, baseSha256 }
}
