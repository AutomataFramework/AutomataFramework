import { forTarget } from '../extensions/target.ts'
import { exportTools } from './targets.ts'
import { targetLimits } from '../assets/budgets.ts'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { projectView, syncHash, type Manifest, type Result } from '@automataframework/core'
import { z } from 'zod'
import { inspectProject } from '../project/check.ts'
import { graphOf, located } from '../project/references.ts'
import {
  context,
  type ExportProject,
  type ExportFile,
  type ExportLimits,
  type ExportPackage,
} from '../lib/tool-module.ts'
import type { Io } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'
import { exportKind } from '../lib/export-settings.ts'
import { checkLimits } from './limits.ts'

type ExportReport = {
  target: string
  contentHash: string
  budgets: ExportLimits
  files?: readonly ExportFile[]
  largest?: readonly ExportFile[]
  package?: ExportPackage
  url?: string
}

const input = z.object({
  target: z.string().min(1).describe('Target to build.'),
  out: z.string().min(1).optional().describe('Destination folder (default dist/<target>).'),
  check: z.boolean().optional().describe('Validate without making a bundle.'),
  publish: z.boolean().optional().describe('Publish the validated package.'),
})
function problem(message: string, fix: string) {
  return fail([{ file: '', line: 0, message, fix }])
}
function gameVersion(folder: string) {
  const path = join(folder, 'package.json')
  return existsSync(path)
    ? z.object({ version: z.string().default('0.0.0') }).parse(JSON.parse(readFileSync(path, 'utf8'))).version
    : '0.0.0'
}

async function run(options: z.output<typeof input>, io: Io): Promise<Result<ExportReport>> {
  const quiet = { ...io, say: () => {} }
  const checked = await inspectProject({ target: options.target }, quiet, [exportTools])
  if (!checked.ok) return checked
  const { project, targets, on, tools: extensionTools } = checked.value
  const target = targets.find((item) => item.id === options.target)
  if (!target)
    return problem(
      'This target is not installed: ' + options.target,
      'Add @automataframework/export-' + options.target + ' to automata.config.ts.',
    )
  const settings = exportKind.schema.safeParse(project.files.get(exportKind.path)).data
  const block = settings?.targets[target.id]
  if (block?.enabled === false) return problem(target.id + ' is disabled.', 'Enable it in config/export.json.')
  if (options.publish && !target.publish) return problem(target.id + ' cannot publish.', 'Omit --publish.')
  const parsed = target.settings.safeParse(block?.settings === undefined ? {} : block.settings)
  if (!parsed.success) return problem(target.id + ': ' + parsed.error.message, 'Correct config/export.json.')
  const contentHash = syncHash(project.files)
  const manifest = project.files.get('automata.json') as Manifest
  const selection = forTarget(target.id, manifest, graphOf(io.cwd, project), on, extensionTools, project.files)
  const files = new Map([...project.files].filter(([key]) => !selection.omit(key)))
  files.set('automata.json', selection.manifest)
  const game: ExportProject = {
    ...projectView(files, graphOf(io.cwd, { ...project, files })),
    ...(on.size && { extensions: selection }),
    contentHash,
    folder: io.cwd,
    id: manifest.id,
    name: manifest.name,
    version: gameVersion(io.cwd),
  }
  const problems = await target.validate(game, parsed.data)
  if (problems.length) return fail(problems.map((found) => located(io.cwd, found)))
  const report = { target: target.id, contentHash, budgets: targetLimits(target, settings) }
  if (options.check) return ok(report)
  const output = resolve(io.cwd, options.out ?? join('dist', target.id))
  const stage = mkdtempSync(join(tmpdir(), 'automata-export-'))
  const tools = context(quiet)
  try {
    const build = await target.build(game, parsed.data, { ...tools, folder: stage })
    try {
      checkLimits(build.files, report.budgets)
    } catch (error) {
      return problem(target.id + ' ' + String(error), 'Compress large files or remove unused assets before exporting.')
    }
    const made = await target.package(build, parsed.data, { ...tools, folder: output })
    const published = options.publish ? await target.publish?.(made, parsed.data, tools) : undefined
    const largest = build.files.toSorted((left, right) => right.bytes - left.bytes).slice(0, 10)
    return ok({ ...report, files: build.files, largest, package: made, ...published })
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

export const exportGame = {
  summary: 'Build a game for a host.',
  input,
  async run(options: z.output<typeof input>, io: Io) {
    try {
      return await run(options, io)
    } catch (error) {
      return problem(
        error instanceof Error ? error.message : String(error),
        'Check the target settings and destination folder.',
      )
    }
  },
}
