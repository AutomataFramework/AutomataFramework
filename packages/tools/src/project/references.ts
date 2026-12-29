import { hash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  checkProject,
  contentKey,
  kindOf,
  diffFiles,
  invertTransaction,
  parseJson,
  referenceGraph,
  renameOps,
  repairOps,
  type ContentProblem,
  type ContentFiles,
  type Sha256,
  type Problem,
  type Transaction,
} from '@automataframework/core'
import { z } from 'zod'
import { codeFiles } from '../check-game-state/code.ts'
import { finish, tried } from '../edit/edit.ts'
import { writeProject } from '../edit/folder.ts'
import { diskPath, readProject, type Project } from '../export/read-project.ts'
import { gate, type Gate } from '../export/check.ts'
import { formProblems } from '../export/standard-form.ts'
import type { Io } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'

const sources = (cwd: string) => new Map(codeFiles(cwd).map(({ file, lines }) => [file, lines.join('\n')]))
export const graphOf = (cwd: string, project: Project) => referenceGraph(project.files, project.kinds, sources(cwd))

export function located(cwd: string, { file: key, path, message, fix }: ContentProblem): Problem {
  const file = diskPath(key)
  let line = 1
  if (contentKey(key).ok && existsSync(join(cwd, file))) {
    const parsed = parseJson(readFileSync(join(cwd, file), 'utf8'))
    if (parsed.ok) line = parsed.lineOf(path.map((step) => (typeof step === 'object' ? step.id : step)))
  }
  return { file, line, message, fix }
}

function assetFiles(cwd: string, files: ContentFiles) {
  const manifest = files.get('automata.json')
  const rows = manifest && typeof manifest === 'object' && 'assets' in manifest ? manifest.assets : undefined
  const paths = Array.isArray(rows) ? rows.map((row): unknown => row?.path) : []
  const assets = new Map<string, { bytes: number; sha256: Sha256 }>()
  const root = join(cwd, 'public')
  function add(path: string) {
    if (assets.has(path) || !contentKey(path).ok) return
    const data = readFileSync(join(root, path))
    assets.set(path, { bytes: data.byteLength, sha256: hash('sha256', data) as Sha256 })
  }
  function discover(folder: string) {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      const path = folder + entry.name
      if (entry.isDirectory()) discover(path + '/')
      // A generated detail level can be byte-identical to its model. It is never a hand move.
      else if (entry.isFile() && !files.has(path) && !/^models\/[\w-]+\/lod[01]\.glb$/.test(path)) add(path)
    }
  }
  if (paths.length && existsSync(root)) {
    const listed = new Set(paths.filter((path): path is string => typeof path === 'string' && contentKey(path).ok))
    let missing = false
    for (const path of listed) {
      if (existsSync(join(root, path)) && statSync(join(root, path)).isFile()) add(path)
      else missing = true
    }
    if (missing) discover('')
  }
  return { assets, paths }
}

/** Preserve the loader's more specific locations for unreadable files and the text check's first differing line. */
export function projectProblems(
  cwd: string,
  gated: Gate,
  project: Project,
  form: Problem[],
  checks: NonNullable<Parameters<typeof checkProject>[2]>['checks'] = [],
) {
  const { files, kinds } = project
  const { assets, paths } = assetFiles(cwd, files)
  const reported = new Set(gated.problems.map((problem) => problem.message))
  const problems = checkProject(files, kinds, { assets, checks })
  return problems
    .filter(({ file, path, message, fix }) => {
      if (message.startsWith('asset-missing:')) {
        const assetPath = typeof path[1] === 'number' && paths[path[1]]
        return typeof assetPath !== 'string' || !reported.has(`${assetPath} is missing.`)
      }
      if (
        message.startsWith('uid-twice') ||
        message.startsWith('uid-changed') ||
        message.includes(' moved to ') ||
        message.startsWith('The id differs from ') ||
        message.includes('Its budget is') ||
        (fix.startsWith('Move it to ') && !(gated.checked && file.startsWith('messages/')))
      )
        return true
      if (!gated.manifest || file.startsWith('messages/') || !kindOf(file, files.get(file) ?? null, kinds)) return false
      if (message.startsWith('Missing uid in') && gated.manifest.content.some((row) => row.path === file && row.uid))
        return true
      return !form.some((problem) => problem.file === diskPath(file))
    })
    .map((found) => located(cwd, found))
}

export function saveRepairs(io: Io, gated: Gate, before: Project) {
  const { cwd } = io
  const current = readProject(cwd, gated.kinds)
  const graph = graphOf(cwd, current)
  const plan = repairOps(
    current.files,
    graph,
    assetFiles(cwd, current.files).assets,
    checkProject(current.files, current.kinds),
  )
  if (!plan.ok) return fail(plan.problems.map((problem) => located(cwd, problem)))
  const rewrite = new Set(formProblems(cwd, gated.kinds).map(({ file }) => file.replace(/^public\//, '')))
  const ops = [...diffFiles(before.files, current.files), ...plan.value]
  const transaction: Transaction = { id: 'repair', label: 'Repair content', author: 'automata check', base: 0, ops }
  const applied = tried(cwd, { ...before, kinds: current.kinds }, transaction)
  if (!applied.ok) return applied
  for (const op of plan.value) {
    if (op.op === 'set' && op.file === 'automata.json' && op.path.at(-1) === 'id') {
      for (const mention of graph.code)
        if (mention.id === op.from) io.say(`${mention.file}, line ${mention.line}: Review "${mention.id}" in code.`)
    }
  }
  const changed = writeProject(cwd, { ...before, kinds: current.kinds }, applied.value.files, rewrite)
  for (const key of changed) io.say(`Saved ${diskPath(key)} in the standard form.`)
  return ok({ changed, undo: invertTransaction({ ...transaction, ops: applied.value.ops }, 'undo', 1).ops })
}

const input = z.object({
  kind: z.string().describe('The kind of file or asset.'),
  from: z.string().describe('Its current id.'),
  to: z.string().describe('The new id.'),
  codeReviewed: z.boolean().optional().describe('Confirm that you reviewed every mention in code.'),
})

export const rename = {
  summary: 'Rename a content id and its references in one edit.',
  input,
  async run({ kind, from, to, codeReviewed }: z.output<typeof input>, io: Io) {
    const { cwd } = io
    const project = readProject(cwd, (await gate(cwd)).kinds)
    const code = sources(cwd)
    const graph = referenceGraph(project.files, project.kinds, code)
    const plan = renameOps(project.files, graph, kind, from, to)
    if (!plan.ok) return fail(plan.problems.map((problem) => located(cwd, problem)))
    const mentions = graph.code.filter((mention) => mention.id === from)
    for (const { file, line } of mentions) io.say(`${file}, line ${line}: Review "${from}" in code.`)
    const source = [...code.values()].join('\n')
    if (
      mentions.length ||
      source.includes(kind) ||
      graph.edges.some((edge) => edge.kind === kind && edge.file.startsWith('tests/states/'))
    ) {
      const version = Number(/\bversion\s*:\s*(\d+)/.exec(source)?.[1] ?? 1)
      io.say(
        `If saved state holds a ${kind} id, raise version to ${version + 1} and add { part: 'game', from: ${version}, step: old => migrate(old, '${from}', '${to}') } to versions. Update only saved ${kind} ids.`,
      )
    }
    if (mentions.length && !codeReviewed)
      return fail([
        {
          file: '',
          line: 1,
          message: 'Code may still use this id.',
          fix: 'Review those lines and run again with --code-reviewed.',
        },
      ])
    const transaction = {
      id: 'rename',
      label: `Rename ${from} to ${to}`,
      author: 'automata rename',
      base: 0,
      ops: plan.value,
    }
    const applied = tried(cwd, project, transaction)
    if (!applied.ok) return applied
    return finish(cwd, project, applied.value.files, [{ ...transaction, ops: applied.value.ops }], io)
  },
}
