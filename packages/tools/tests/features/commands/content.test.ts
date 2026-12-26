import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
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
import { scoreGoal } from '../../../../../tests/fixtures/external-extension/index.ts'
import { gate } from '../../../src/export/check.ts'
import { readProject, type Project } from '../../../src/export/read-project.ts'
import { writeProject } from '../../../src/edit/folder.ts'
import { asWritten, mcp, templateGame } from '../../lib/tools.ts'

const values: Record<string, Json> = {
  extension: { label: 'Extra', version: '1', framework: '1', files: {}, offers: {} },
  palette: { colours: ['#112233'] },
  emitter: {
    seed: 1,
    count: 1,
    life: 1,
    size: 1,
    speed: { least: 1, most: 2 },
    spread: 1,
    direction: [1, 0, 0],
    gravity: 1,
    colours: ['#112233'],
    material: 'spark',
    fade: 'none',
    lessMotion: 'still',
  },
  feel: { entries: [] },
  export: { targets: { web: { enabled: true } } },
  sound: { file: 'rain' },
  audioBusLayout: { buses: [{ id: 'master', label: 'Master' }] },
  pipelines: { entries: [] },
  shader: { use: 'material', source: 'ink', fields: [] },
  clip2D: { frames: [{ id: 'a', picture: 'coin', ticks: 1 }], loop: true, markers: [] },
  animation2D: {
    parameters: {},
    layers: [{ id: 'a', start: 'idle', states: [{ id: 'idle', clip: 'rest' }], transitions: [] }],
  },
  messageNotes: { texts: {} },
  controls: { actions: [{ id: 'jump', label: 'Jump', kind: 'button', keys: [], pad: [] }], players: [] },
  episodes: {
    episodes: [{ id: 'one', name: 'First', status: 'out' }],
    editions: [{ id: 'all', name: 'Complete', opens: ['one'] }],
  },
  rules: { rules: [] },
  worldState: { qualities: [] },
  scene2D: { objects: [] },
  cameras2D: { zoom: 1, follow: { target: 'hero', smoothTicks: 1 }, shots: [] },
  tilemap2D: { tiles: 'tiles', tileSize: 16, layers: [] },
  path2D: {
    curve: 'straight',
    points: [
      { id: 'a', position2D: { x: 0, y: 0 } },
      { id: 'b', position2D: { x: 1, y: 1 } },
    ],
  },
  screen: { items: [] },
  hud: { items: [] },
  flow: { start: 'menu', screens: {} },
  online: {},
  theme: {},
  credits: { lines: [] },
  page: {},
  select: { tabs: [{ id: 'local', type: 'map', map: 'yard' }] },
  scoreGoal: { points: 20 },
  quest: { label: 'Collect' },
}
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

test('A-31 every registered kind restores the folder on delete and on each undo', async () => {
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
    const project = readProject(cwd, { ...(await gate(cwd)).kinds, scoreGoal })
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
      expect(Object.hasOwn(values, name), name).toBe(true)
      const missing = createContentOps(start, kind, id)
      if ('problems' in missing) {
        const fields = missing.problems[0]!.fix.split("'")[1]!
        expect(createContentOps(start, kind, id, JSON.parse(fields)), name).toHaveProperty('ops')
      }
      const create = planned(createContentOps(start, kind, id, values[name]))
      const undoCreate = apply(cwd, project, create)
      const created = bytes(cwd)
      expect(created).not.toEqual(before)
      if (['pipelines', 'feel', 'audioBusLayout'].includes(name))
        expect(JSON.stringify(createContentOps(view(project), kind, 'other', values[name]))).toContain('taken')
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
    expect(tried).toEqual(expect.arrayContaining(['quest', 'scoreGoal', 'pipelines', 'feel', 'audioBusLayout']))
    expect([...tried, ...excluded.keys()].toSorted()).toEqual([...project.kinds.keys()].toSorted())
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
      expect((await asWritten(cwd, ['create', kind, id, '--values', JSON.stringify(values['palette'])])).code).toBe(0)
    const project = readProject(cwd, (await gate(cwd)).kinds)
    const plan =
      action === 'create'
        ? createContentOps(view(project), coreKinds.palette, id, values.palette)
        : deleteContentOps(view(project), coreKinds.palette, id)
    const fields = action === 'create' ? values.palette : undefined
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
