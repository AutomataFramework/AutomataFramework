import { expect, test } from 'bun:test'
import { cpSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  connectRemote,
  createSimulation,
  developModule,
  drawFrame,
  engineFor,
  fieldActionOps,
  memoryPorts,
  openRenderer,
  serveRemote,
  type Json,
  type Module,
} from '@automataframework/core'
import { description, fixture } from '../../lib/extension.ts'
import { asWritten, mcp } from '../../lib/tools.ts'
import { check as checkProject } from '../../../src/index.ts'
import { discover, syncIndex } from '../../../src/extensions/discover.ts'
import { extensionKind, type InspectorAction } from '../../../src/sync/index.ts'

const key = 'content/yard.json'
const coin = ['objects', { id: 'coin' }, 'position2D', 'x']
const move = { id: 'move', label: 'Move coin', on: 'scene2D', set: [{ path: coin, to: 180 }] } satisfies InspectorAction
const channel = { id: 'score:coins', label: 'Coins', type: 'graph', unit: 'count' } as const
const score = { ...description('score'), inspectorActions: [move], monitors: [channel] }

test('A-32b lists buttons and channels without running code and streams enabled channels in memory', async () => {
  const { cwd, add, project } = fixture()
  const source = 'tests/fixtures/external-extension'
  const folder = join(cwd, 'extensions/score')
  cpSync(join(source, 'extension.json'), join(folder, 'extension.json'))
  const found = discover(cwd).get('./score')!
  const points = { id: 'score:points', label: 'Points', type: 'graph', unit: 'count' } as const
  expect(found.inspectorActions).toEqual([
    { id: 'reset', label: 'Reset goal', on: 'scoreGoal', set: [{ path: ['points'], to: 1 }] },
  ])
  expect(found.monitors).toEqual([points])
  const goal = 'goals/first.json'
  const files = new Map([[goal, { points: 5 }]])
  expect(fieldActionOps(files, goal, [], found.inspectorActions![0]!)).toEqual({
    ok: true,
    value: [{ op: 'set', file: goal, path: ['points'], from: 5, to: 1 }],
  })
  for (const name of ['index.ts', 'bend.ts']) cpSync(join(source, name), join(folder, name))
  const other = { ...channel, id: 'light:count' }
  add({ ...description('light'), monitors: [other] })
  add({ ...description('off'), monitors: [{ ...channel, id: 'off:count' }] })
  project({ extensions: ['!off'] })
  syncIndex(cwd, discover(cwd))
  const { extensions } = (await import(pathToFileURL(join(cwd, 'extensions/index.ts')).href)) as {
    extensions: Module[]
  }
  const game = { ...channel, id: 'players' }
  const { plan, content } = await engineFor({
    modules: [...extensions, developModule({ monitors: [game] })],
  }).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 8 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  drawFrame(simulation, renderer)
  const [local, server] = memoryPorts({ origin: 'http://localhost', token: 'session' })
  const stop = serveRemote(renderer, server)
  const client = connectRemote(local)
  try {
    expect(await client.call('plan.order')).toEqual({ order: plan.order, monitors: [game, other, points] })
    const heard: Json[] = []
    client.on('develop.monitors', (sample) => heard.push(sample))
    await client.call('time.pause')
    await client.call('time.step')
    expect(heard).toEqual([{ tick: 1, values: { 'score:points': 1 } }])
  } finally {
    stop()
    client.close()
    plan.destroy()
  }
})

test('press: command line applies one transaction and undo restores the exact bytes', async () => {
  const { cwd, add, read } = fixture()
  add({ ...score, inspectorActions: [{ ...move, set: [...move.set, { path: [...coin.slice(0, -1), 'y'], to: 50 }] }] })
  const before = read('public/' + key)
  const result = await asWritten(cwd, ['press', key, '[]', 'move'])
  expect(result.code, result.said).toBe(0)
  const change = JSON.parse(result.said.split('\n').at(-1)!)
  expect(change.ops).toHaveLength(2)
  expect(JSON.parse(read('public/' + key)).objects[1].position2D).toEqual({ x: 180, y: 50 })
  expect((await asWritten(cwd, ['edit', '--ops', JSON.stringify(change.undo)])).code).toBe(0)
  expect(read('public/' + key)).toBe(before)
  const nested = await asWritten(cwd, ['press', key, JSON.stringify(coin), 'move'])
  expect(nested.said).toContain('Unknown button')
  const wrong = await asWritten(cwd, ['press', key, '[]', 'gone'])
  expect(wrong.code).toBe(1)
  expect(wrong.said).toContain('Use a unique action id')
  add({ ...score, inspectorActions: [{ ...move, set: [...move.set, { path: ['missing', 'x'], to: 10 }] }] })
  expect((await asWritten(cwd, ['press', key, '[]', 'move'])).code).toBe(1)
  expect(read('public/' + key)).toBe(before)
})

const labelPath = ['objects', { id: 'coin' }, 'components', 'label2D']
function labelledCoin() {
  const game = fixture()
  const yard = JSON.parse(game.read('public/' + key))
  yard.objects[1].components = { label2D: { text: 'Coin' } }
  game.write('public/' + key, JSON.stringify(yard, null, 2) + '\n')
  return game
}

test('press: MCP resolves a component and a field of a custom kind and returns undo', async () => {
  const { cwd, write, read, add, project } = labelledCoin()
  add({
    ...score,
    inspectorActions: [
      { on: 'label2D', id: 'name', label: 'Rename', set: [{ path: ['text'], to: 'Gold' }] },
      { on: 'runner', id: 'reset', label: 'Reset runner', set: [{ path: ['speed'], to: 2 }] },
    ],
  })
  const reset = { id: 'reset', label: 'Reset', set: [{ path: ['speed'], to: 1 }] }
  project({ kinds: { runner: 'runner.schema.json' } })
  write(
    'public/runner.schema.json',
    JSON.stringify({
      type: 'object',
      properties: {
        speed: { type: 'number', 'x-automata': { label: 'Speed', unit: 'metrePerSecond', actions: [reset] } },
      },
      required: ['speed'],
    }),
  )
  const made = await asWritten(cwd, ['create', 'runner', 'hero', '{"speed":4}'])
  expect(made.code, made.said).toBe(0)
  const runner = JSON.parse(made.said.split('\n').at(-1)!).changed.find((name: string) => name.endsWith('hero.json'))
  for (const given of [
    { key, path: labelPath, action: 'name', to: 'Gold' },
    { key: runner, path: [], action: 'reset', to: 2 },
    { key: runner, path: ['speed'], action: 'reset', to: 1 },
  ]) {
    const before = read('public/' + given.key)
    // oxlint-disable-next-line no-await-in-loop -- undo each button before the next edit of this project
    const result = await mcp(cwd, 'press_action', given)
    expect(result.error, result.said).toBe(false)
    const { undo, ops } = JSON.parse(result.said.slice(result.said.indexOf('\n{')))
    expect(ops).toMatchObject([{ to: given.to }])
    // oxlint-disable-next-line no-await-in-loop -- restore the project before the next press
    expect((await mcp(cwd, 'edit_content', { ops: JSON.stringify(undo) })).error).toBe(false)
    expect(read('public/' + given.key)).toBe(before)
  }
})

test('press forwards the key, path and parameters to an open command from both clients', async () => {
  const { cwd, write, add } = labelledCoin()
  const button = {
    on: 'label2D',
    id: 'measure',
    label: 'Measure',
    tool: 'measure coin',
    params: { margin: 2, key: 'wrong' },
  }
  add({ ...score, inspectorActions: [button], files: { tools: 'tools.ts' }, offers: { commands: ['measure coin'] } })
  const zod = pathToFileURL(createRequire(import.meta.url).resolve('zod')).href
  write(
    'extensions/score/tools.ts',
    "import {z} from '" +
      zod +
      `'
    export default {name:'score', commands:[{name:'measure coin',tool:'measure_coin',summary:'Measure',
    input:z.object({key:z.string(),path:z.array(z.any()),margin:z.number()}),
    async run(data){return {ok:true,data}}}]}`,
  )
  const check = await asWritten(cwd, ['check'])
  expect(check.code, check.said).toBe(0)
  expect((await checkProject.run({}, { cwd, env: {}, say: () => {} })).ok).toBe(true)
  const cli = await asWritten(cwd, ['press', key, JSON.stringify(labelPath), 'measure'])
  expect(cli.code, cli.said).toBe(0)
  const expected = { key, path: labelPath, margin: 2 }
  expect(JSON.parse(cli.said)).toEqual(expected)
  const result = await mcp(cwd, 'press_action', { key, path: labelPath, action: 'measure' })
  expect(result.error, result.said).toBe(false)
  expect(JSON.parse(result.said.slice(result.said.indexOf('\n{')))).toEqual(expected)
})

test('check and press give fixes for missing targets, commands and channel declarations', async () => {
  const { cwd, add, write } = fixture()
  const tool = { on: 'scene2D', id: 'run', label: 'Run', tool: 'missing' }
  add({ ...score, inspectorActions: [tool, { ...move, on: 'unknown' }] })
  write('extensions/score/counter.ts', "// monitor(s,'ignore',0)\nmonitor(s, 'score:missing', 1)")
  write(
    'src/counter.ts',
    `import {monitor as record} from '@automataframework/core'
    monitor(s,'score:coins',1)
    const name = 'forgotten'
    record(simulations.get(a,b), /* channel */ name, 1)
    monitor(s, 'oops', 1)
    helper.monitor(s, 'ignoreMember', 1)
    helper ?. /* optional */ monitor(s, 'ignoreOptional', 1)
    export const note = "monitor(s,'ignore',0)"`,
  )
  const check = await asWritten(cwd, ['check'])
  expect(check.code).toBe(1)
  for (const word of [
    'unknown',
    'Set "on"',
    'missing',
    'Set "tool"',
    'score:missing',
    'extension.json',
    'oops',
    'forgotten',
    'developModule',
  ])
    expect(check.said).toContain(word)
  expect(check.said).not.toMatch(/ignore|Undeclared monitor "score:coins"/)
  const result = await mcp(cwd, 'press_action', { key, path: [], action: 'run' })
  expect(result.error).toBe(true)
  expect(result.said).toContain('automata --help')
})

test('check accepts a channel declared by the game in developModule', async () => {
  const { cwd, read, write } = fixture()
  write(
    'src/game.ts',
    "import {developModule, monitor} from '@automataframework/core'\n" +
      read('src/game.ts').replace(
        'modules: [module2D()]',
        "modules: [module2D(), developModule({monitors:[{id:'busy',label:'Busy',type:'graph'}]})]",
      ) +
      "\nexport function count(simulation) { monitor(simulation, 'busy', 4) }",
  )
  const result = await asWritten(cwd, ['check'])
  expect(result.code, result.said).toBe(0)
})

test('check validates a field command before any file of the kind exists and suggests a missing on', async () => {
  const { cwd, project, write } = fixture()
  project({ kinds: { runner: 'runner.schema.json' } })
  const note = { label: 'Speed', unit: 'metrePerSecond', actions: [{ id: 'run', label: 'Run', tool: 'missing-tool' }] }
  write(
    'public/runner.schema.json',
    JSON.stringify({ type: 'object', properties: { speed: { type: 'number', 'x-automata': note } } }),
  )
  const result = await asWritten(cwd, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('missing-tool')
  expect(result.said).toContain('automata --help')
  write('extensions/score/extension.json', JSON.stringify({ ...score, inspectorActions: [{ ...move, on: undefined }] }))
  const malformed = await asWritten(cwd, ['check'])
  expect(malformed.code).toBe(1)
  expect(malformed.said).toContain('existing kind or component in "on"')
})

test('check tells an extension how to fix a monitor id with the wrong prefix', async () => {
  const { cwd, add } = fixture()
  add({ ...score, monitors: [{ ...channel, id: 'other:count' }] })
  const result = await asWritten(cwd, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('other:count')
  expect(result.said).toContain('score:<name>')
})

test('extension.json requires one button operation and unique namespaced monitor ids', () => {
  for (const button of [
    { ...move, on: undefined },
    { ...move, label: '' },
    { ...move, set: undefined },
    { ...move, tool: 'both' },
    { ...move, set: [] },
  ])
    expect(extensionKind.schema.safeParse({ ...score, inspectorActions: [button] }).success).toBe(false)
  for (const id of ['count', 'score:', 'score:bad.id', 'score:a:b', 'score:bad name'])
    expect(extensionKind.schema.safeParse({ ...score, monitors: [{ ...channel, id }] }).success).toBe(false)
  expect(extensionKind.schema.safeParse({ ...score, monitors: [channel, channel] }).success).toBe(false)
})
