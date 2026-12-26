import { execFileSync } from 'node:child_process'
import { expect, test } from 'bun:test'
import {
  connectRemote,
  createSimulation,
  developModule,
  drawFrame,
  engineFor,
  hashState,
  memoryPorts,
  messagePort,
  monitor,
  openRenderer,
  step,
  timeTravel,
  type Json,
  shared,
  serveRemote,
  type Play,
  type RemoteSession,
} from '@automataframework/core'
import { directorModule } from '@automataframework/extensions/director'

const session = { origin: 'http://localhost', token: 'session' }
const start = { players: 1, seed: 14 }
const channels = [
  { id: 'agents', label: 'Busy', type: 'graph' },
  { id: 'queue', label: 'Work', type: 'table' },
] as const
async function open(options: RemoteSession = session, peer = options) {
  const director = directorModule({
    director: { format: 1, id: 'story', kind: 'director', phases: [{ id: 'day' }] },
    sequences: [
      {
        format: 3,
        id: 'walk',
        kind: 'sequence',
        steps: [
          { id: 'first', type: 'wait', ticks: 3 },
          { id: 'second', type: 'wait', ticks: 4 },
          { id: 'last', type: 'wait', ticks: 5 },
        ],
      },
    ],
  })
  const yard = shared('yard', { player: { x: 1, y: 2 } })
  const { plan, content } = await engineFor({
    shared: [yard],
    modules: [director, developModule({ monitors: channels })],
    systems: {
      onTick: [
        (simulation) => {
          monitor(simulation, 'agents', 3)
          monitor(simulation, 'queue', { name: 'go', count: 7 })
        },
      ],
    },
  }).build()
  const simulation = createSimulation(plan, content, start)
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  drawFrame(simulation, renderer)
  const [local, server] = memoryPorts(options, peer)
  const stop = serveRemote(renderer, server)
  const client = connectRemote(local)
  return {
    simulation,
    plan,
    content,
    client,
    renderer,
    call: client.call,
    time: renderer.shared(timeTravel),
    [Symbol.dispose]() {
      stop()
      client.close()
      plan.destroy()
    },
  }
}
test('A-30b channel samples are once per tick and cannot change replay state', async () => {
  using run = await open()
  const { client, call, simulation, plan, content } = run
  expect(await call('plan.order')).toEqual({ order: plan.order, monitors: channels })
  const heard: Json[] = []
  const off = client.on('develop.monitors', (sample) => heard.push(sample))
  await call('time.pause')
  await call('time.step', 2)
  off()
  await call('time.step')
  expect(heard).toEqual([1, 2].map((tick) => ({ tick, values: { agents: 3, queue: { name: 'go', count: 7 } } })))
  using other = createSimulation(plan, content, start)
  for (let i = 0; i < 3; i++) step(other, [])
  expect(hashState(other)).toBe(hashState(simulation))
  expect(() => monitor(simulation, 'agent', 4)).toThrow('Closest names: "agents"')
  await Promise.all(
    ['screens.check', 'sound.preview', 'toString', 'feel.preview', 'animation.preview', 'access.preview'].map(
      (method) => expect(call(method)).rejects.toMatchObject({ code: -32601, message: 'Method not found' }),
    ),
  )
  await expect(call('unknown', '😀'.repeat(1048576))).rejects.toThrow('4 MB')
  client.close()
  await expect(call('simulation.hash')).rejects.toThrow('closed')
})
test('A-30b sequence marks rewind to the preceding tick and recorded commands replay', async () => {
  using run = await open()
  const { call, time, plan, content, simulation } = run
  await call('develop.place', { x: 4, y: 7 })
  await call('develop.trigger', { event: 'teleported' })
  await call('develop.startSequence', { id: 'walk' })
  await call('sequence.breakpoints', [['second'], ['last']])
  for (let i = 0; i < 12; i++) step(simulation, [])
  expect(time.paused).toBe(true)
  expect(await call('sequence.state')).toMatchObject([{ id: 'walk', lanes: [{ path: ['first'] }] }])
  const mark = time.tick
  await call('sequence.step')
  expect(time.tick).toBe(mark + 1)
  expect(await call('sequence.state')).toMatchObject([{ id: 'walk', lanes: [{ path: ['second'] }] }])
  await call('sequence.continue')
  for (let i = 0; i < 8; i++) step(simulation, [])
  expect(time.paused).toBe(true)
  await call('sequence.step')
  expect(await call('sequence.state')).toMatchObject([{ id: 'walk', lanes: [{ path: ['last'] }] }])
  const play = (await call('time.play')) as Play
  using other = createSimulation(plan, content, start)
  for (const [count, inputs] of play.runs) for (let i = 0; i < count; i++) step(other, inputs)
  expect(play.end.hash).toBe(hashState(other))
  expect(hashState(simulation)).toBe(hashState(other))
  expect(play.runs[0]![1][0]!.commands?.map((item) => item.name)).toEqual([
    'develop.place',
    'develop.trigger',
    'develop.startSequence',
  ])
  await expect(call('develop.place', { subject: 'nobody', x: 0, y: 0 })).rejects.toThrow('player:')
  await expect(call('develop.trigger', { event: 'missing' })).rejects.toThrow('declared event')
  await expect(
    call('develop.trigger', { event: 'teleported', a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, h: 0 }),
  ).rejects.toThrow('seven')
})
test('A-30b ports fail closed before dispatch and check each request', async () => {
  expect(() => messagePort({} as Window, { origin: '*', token: 'secret' })).toThrow('fixed origin')
  await Promise.all(
    [
      { ...session, token: '' },
      { ...session, origin: 'https://foreign.test' },
    ].map(async (peer) => {
      using run = await open(session, peer)
      await expect(run.call('time.step')).rejects.toThrow('refused')
      expect(run.time.tick).toBe(0)
    }),
  )
  const remote = { ...session, origin: 'https://game.test' }
  using denied = await open(remote)
  await expect(denied.call('simulation.state')).rejects.toThrow('refused')
  let active = true
  using readOnly = await open({ ...remote, guard: (action) => active && action === 'read' })
  await readOnly.call('time.step')
  await expect(readOnly.call('content.submit', {})).rejects.toThrow('refused')
  active = false
  await expect(readOnly.call('time.step')).rejects.toThrow('refused')
  expect(readOnly.time.tick).toBe(1)
})

test('A-30b production refuses each development command even with an explicit module', () => {
  execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      `
    import assert from 'node:assert/strict'
    import { createSimulation, developModule, engineFor, monitor, step } from './packages/core/src/index.ts'
    const {plan,content}=await engineFor({modules:[developModule()]}).build()
    for (const name of ['develop.place','develop.trigger','develop.startSequence']) {
      using simulation=createSimulation(plan,content,{players:1,seed:1})
      monitor(simulation,'undeclared',1)
      assert.throws(()=>step(simulation,[{down:[],sticks:{},commands:[{name}]}]),/development build/)
    }
  `,
    ],
    { env: { ...process.env, NODE_ENV: 'production' } },
  )
})
test('A-30b a pending command survives a trip through recorded inputs', async () => {
  using run = await open()
  await run.call('time.pause')
  await run.call('time.step', 3)
  await run.call('time.seek', 1)
  await run.call('develop.place', { x: 12, y: 15 })
  await run.call('time.step', 3)
  const play = (await run.call('time.play')) as Play
  expect(play.runs.at(-1)?.[1][0]?.commands?.[0]?.name).toBe('develop.place')
})
