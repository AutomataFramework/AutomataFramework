import { automataBase } from '@automataframework/base-figures'
import { bakeDigest } from '@automataframework/3d/bake'
import {
  contentValue,
  type FolderFiles,
  type Manifest,
  parseJson,
  readContent,
  type Problem,
} from '@automataframework/core'
import { baseFigureTemplate, type BaseFigureTemplate } from '../recipe/template.ts'
import { readJson, readText, suppliedModel } from '../recipe-files/files.ts'

/** Pairs base model bytes with a template for shaping. */
export type PreparedFigure = { id: string; bytes: Uint8Array; template?: BaseFigureTemplate }

export class TemplateFileError extends Error {
  readonly problems: Problem[]
  constructor(problems: Problem[]) {
    super(problems[0]!.message)
    this.problems = problems
  }
}

export async function projectFigure3D(project: FolderFiles, id: string) {
  const text = await readText(project, 'automata.json').catch((error: unknown) => {
    if (error instanceof Error && error.message === 'Missing file automata.json') return undefined
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  })
  if (text === undefined) return id
  const manifest = JSON.parse(text) as Manifest
  const entry = manifest.content.find((item) => item.kind === baseFigureTemplate.name && item.id === id)
  if (!entry) return id
  const file = entry.path
  if (!file.endsWith('.json')) throw Error()
  const parsed = parseJson(
    await readText(project, file).catch(() => {
      throw Error()
    }),
  )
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
  return { id, template, bytes: await project.read(model.path), file, lineOf: parsed.lineOf }
}

export async function suppliedTemplate(supplied: FolderFiles, id: string) {
  const entry = automataBase.find((item) => item.id === id)
  if (!entry) throw Error('List a baseFigureTemplate3D file for "' + id + '" in automata.json.')
  const template = contentValue(baseFigureTemplate, await readJson(supplied, entry.template))
  if (template.id !== id || template.model !== entry.asset.id)
    throw Error('The supplied template does not match "' + id + '".')
  return template
}

export function preparedFigure({ id, template: input, bytes }: Required<PreparedFigure>) {
  const template = contentValue(baseFigureTemplate, input)
  if (template.id !== id) throw Error('The template id does not match the prepared figure.')
  return { template, bytes, baseSha256: bakeDigest(bytes) }
}

export async function verified(supplied: FolderFiles, base: string | PreparedFigure) {
  const id = typeof base === 'string' ? base : base.id
  if (typeof base !== 'string' && base.template) return preparedFigure({ ...base, template: base.template })
  const template = await suppliedTemplate(supplied, id)
  const entry = automataBase.find((item) => item.asset.id === template.model)!
  const file = entry.asset.path
  const { bytes, source } = await suppliedModel(supplied, file, typeof base === 'string' ? undefined : base.bytes)
  const baseSha256 = bakeDigest(bytes)
  if (
    !source
      .split(/\r?\n/)
      .some((line) => line.startsWith('| ' + file + ' | ') && line.endsWith(' | ' + baseSha256 + ' |'))
  )
    throw new Error(file + ' does not match the published base figure.')
  return { template, bytes, baseSha256 }
}
