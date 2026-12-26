import { expect, test } from 'bun:test'
import { mkdirSync, symlinkSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import {
  applyTransaction,
  createContentOps,
  deleteContentOps,
  referenceGraph,
  projectView,
  invertTransaction,
  writeContent,
  coreKinds,
  type Json,
  type AtomicOp,
} from '@automataframework/core'
import { contentKinds } from '../../../../../tests/lib/content-kinds.ts'
import { scoreGoal } from '../../../../../tests/fixtures/external-extension/index.ts'
import { gate } from '../../../src/export/check.ts'
import { readProject, type Project } from '../../../src/export/read-project.ts'
import { writeProject } from '../../../src/edit/folder.ts'
import { asWritten, mcp, templateGame } from '../../lib/tools.ts'

const palette = { colours: ['#112233'] }
const view = ({ files, kinds }: Project) => projectView(files, referenceGraph(files, kinds))
function bytes(root: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const file of readdirSync(root, { recursive: true, withFileTypes: true }))
    if (file.isFile()) {
      const path = join(file.parentPath, file.name)
      result[path] = readFileSync(path, 'base64')
    }
  return result
}
function apply(cwd: string, project: Project, ops: readonly AtomicOp[]) {
  const transaction = { id: 'one', base: 0, label: 'one', author: 'test', ops }
  const result = applyTransaction(project.files, transaction, project.kinds)
  if (!result.ok) throw Error(JSON.stringify(result.conflicts))
  writeProject(cwd, project, result.files)
  project.files = result.files
  return invertTransaction({ ...transaction, ops: result.ops }, 'back', 1).ops
}
function planned(plan: ReturnType<typeof createContentOps>) {
  if ('problems' in plan) throw Error(JSON.stringify(plan.problems))
  return plan.ops
}

test('A-31 every registered kind restores the folder on delete and on each undo', () => {
  const cwd = templateGame()
  try {
    const path = join(cwd, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    manifest.kinds = { quest: 'quest.schema.json' }
    writeFileSync(path, writeContent(coreKinds.manifest, manifest))
    writeFileSync(
      join(cwd, 'public/quest.schema.json'),
      JSON.stringify({ type: 'object', properties: { label: { type: 'string' } }, required: ['label'] }),
    )
    const project = readProject(cwd, { ...contentKinds, scoreGoal })
    const before = bytes(cwd)
    const tried: string[] = []
    const excluded = new Map([
      ['manifest', 'Both commands edit its content list.'],
      ['messages', 'Files come and go with a language.'],
    ])
    for (const [name, kind] of project.kinds) {
      const id = name === 'messageNotes' ? 'notes' : 'extra'
      const start = view(project)
      if (excluded.has(name)) {
        expect(createContentOps(start, kind, id)).toHaveProperty('problems')
        expect(deleteContentOps(start, kind, id)).toHaveProperty('problems')
        continue
      }
      let plan = createContentOps(start, kind, id)
      let fields: Json = {}
      if ('problems' in plan) {
        const fix = plan.problems[0]!.fix
        for (const problem of plan.problems) expect(problem.fix, name).toBe(fix)
        expect(fix, name).toStartWith(`Try automata create ${name} ${id} --values '`)
        fields = JSON.parse(fix.split("'")[1]!)
        plan = createContentOps(start, kind, id, fields)
      }
      expect(plan, name).toHaveProperty('ops')
      const create = planned(plan)
      const undoCreate = apply(cwd, project, create)
      const created = bytes(cwd)
      expect(created).not.toEqual(before)
      if (['pipelines', 'feel', 'audioBusLayout'].includes(name))
        expect(JSON.stringify(createContentOps(view(project), kind, 'other', fields))).toContain('taken')
      const remove = planned(deleteContentOps(view(project), kind, id))
      expect(remove[0]).toMatchObject({ op: 'deleteFile', value: project.files.get(remove[0]!.file) })
      const undoDelete = apply(cwd, project, remove)
      expect(bytes(cwd), name).toEqual(before)
      apply(cwd, project, undoDelete)
      expect(bytes(cwd)).toEqual(created)
      apply(cwd, project, undoCreate)
      expect(bytes(cwd)).toEqual(before)
      tried.push(name)
    }
    expect([...project.kinds.keys()].toSorted()).toEqual(
      [...Object.keys(contentKinds), 'quest', 'scoreGoal'].toSorted(),
    )
    expect([...tried, ...excluded.keys()].toSorted()).toEqual([...project.kinds.keys()].toSorted())
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('A-31 a recursive union suggests a finite tuple for its required entries', () => {
  const entry: z.ZodType = z.lazy(() =>
    z.union([z.tuple([z.literal('group'), entry]), z.tuple([z.literal('wait'), z.int().positive()])]),
  )
  const kind = {
    name: 'script',
    format: 1,
    path: 'scripts/{id}.json',
    schema: z.looseObject({ entries: z.array(entry).min(1) }),
  }
  const files = new Map([['automata.json', { content: [] }]])
  const start = projectView(files, referenceGraph(files, new Map()))
  const plan = createContentOps(start, kind, 'intro')
  if (!('problems' in plan)) throw Error('Missing entries accepted')
  const fields = JSON.parse(plan.problems[0]!.fix.split("'")[1]!)
  expect(fields.entries).toEqual([['wait', 1]])
  expect(createContentOps(start, kind, 'intro', fields)).toHaveProperty('ops')
})

for (const [kind, id, folder] of [
  ['sectors3D', 'town', 'public/content'],
  ['outfit3D', 'cloak', 'public/content'],
  ['appearance3D', 'hero', 'public/content'],
  ['testState', 'start', 'tests/states'],
  ['messageNotes', 'notes', 'messages'],
] as const)
  test('A-31 create discovers the first ' + kind + ' file', async () => {
    const cwd = templateGame()
    try {
      const modules = join(cwd, 'node_modules/@automataframework')
      mkdirSync(modules, { recursive: true })
      for (const pack of ['world-builder', 'characters'])
        symlinkSync(join(import.meta.dirname, '../../../..', pack), join(modules, pack), 'junction')
      expect((await gate(cwd)).problems).toEqual([])
      const before = readFileSync(join(cwd, 'public/automata.json'))
      const command = ['create', kind, id]
      const first = await asWritten(cwd, command)
      const fields = first.said.match(/--values '([^']+)'/)?.[1]
      expect(fields, first.said).toBeDefined()
      const result = await asWritten(cwd, [...command, '--values', fields!])
      expect(result.code, result.said).toBe(0)
      const path = join(cwd, folder, id + '.json')
      const created = readFileSync(path, 'utf8')
      expect(JSON.parse(created)).toMatchObject({ kind, id })
      if (folder !== 'public/content') {
        expect(readFileSync(join(cwd, 'public/automata.json'))).toEqual(before)
        const checked = await asWritten(cwd, ['check'])
        expect(checked.code, checked.said).toBe(0)
      }
      const removed = await asWritten(cwd, ['delete', kind, id])
      expect(removed.code, removed.said).toBe(0)
      if (folder !== 'public/content') {
        const undo = JSON.parse(removed.said.slice(removed.said.indexOf('{'))).undo
        const restored = await asWritten(cwd, ['edit', '--ops', JSON.stringify(undo)])
        expect(restored.code, restored.said).toBe(0)
        expect(readFileSync(path, 'utf8')).toBe(created)
      }
      expect(readFileSync(join(cwd, 'public/automata.json'))).toEqual(before)
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })

async function parity(action: 'create' | 'delete', mode: 'command line' | 'MCP') {
  const cwd = templateGame()
  try {
    const kind = 'palette',
      id = 'extra'
    if (action === 'delete')
      expect((await asWritten(cwd, ['create', kind, id, '--values', JSON.stringify(palette)])).code).toBe(0)
    const project = readProject(cwd, (await gate(cwd)).kinds)
    const plan =
      action === 'create'
        ? createContentOps(view(project), coreKinds.palette, id, palette)
        : deleteContentOps(view(project), coreKinds.palette, id)
    const fields = action === 'create' ? palette : undefined
    const result =
      mode === 'command line'
        ? await asWritten(cwd, [action, kind, id, ...(fields ? ['--values', JSON.stringify(fields)] : [])])
        : await mcp(cwd, action + '_content', { kind, id, ...(fields && { values: fields }) })
    const output = JSON.parse(result.said.slice(result.said.indexOf('{')))
    expect(output.ops).toEqual(planned(plan))
    expect(output.undo).toHaveLength(2)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
test('create: command line returns the planned ops', () => parity('create', 'command line'))
test('delete: command line returns the planned ops', () => parity('delete', 'command line'))
test('create: MCP returns the planned ops', () => parity('create', 'MCP'))
test('delete: MCP returns the planned ops', () => parity('delete', 'MCP'))

test('A-31 refuses invalid ids, missing fields, collisions and every incoming edge', async () => {
  const cwd = templateGame()
  const project = readProject(cwd, (await gate(cwd)).kinds)
  project.files = new Map(project.files).set('screens/second.json', {
    ...(project.files.get('screens/flow.json') as Record<string, Json>),
    id: 'second',
  })
  const initial = view(project)
  expect(JSON.stringify(createContentOps(initial, coreKinds.palette, 'Wrong'))).toContain('Invalid id')
  expect(JSON.stringify(createContentOps(initial, coreKinds.palette, 'yard'))).toContain('taken')
  const notes = createContentOps(initial, coreKinds.messageNotes, 'extra', { texts: {} })
  expect(notes).toMatchObject({ problems: [{ fix: expect.stringContaining('"notes"') }] })
  const problem = createContentOps(initial, coreKinds.palette, 'colours')
  expect(JSON.stringify(problem)).toContain('automata create palette colours --values')
  const graph = referenceGraph(project.files, project.kinds)
  const edges = graph.edges.filter(
    (edge) => edge.id === 'menu' && edge.kind === 'screen' && edge.file !== 'screens/menu.json',
  )
  expect(edges.length).toBeGreaterThan(1)
  const refused = deleteContentOps(initial, project.kinds.get('screen')!, 'menu')
  if (!('problems' in refused)) throw Error('Removed a referenced screen')
  expect(refused.problems.map(({ file, path }) => ({ file, path }))).toEqual(
    edges.map(({ file, path }) => ({ file, path })),
  )
  rmSync(cwd, { recursive: true, force: true })
})
