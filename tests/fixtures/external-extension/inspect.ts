import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
import { extensionKind } from '@automataframework/tools/sync'

const entry = extensionKind.schema.parse(JSON.parse(readFileSync('extension.json', 'utf8')))
const key = 'goals/target.json'
const button = entry.inspectorActions![0]!
assert.deepEqual(fieldActionOps(new Map([[key, { points: 5 }]]), key, [], button), {
  ok: true,
  value: [{ op: 'set', file: key, path: ['points'], from: 5, to: 1 }],
})
if (process.argv[2] === 'remote') {
  const index = process.argv[3]!
  const { extensions }: { extensions: Module[] } = await import(index)
  const { plan, content } = await engineFor({ modules: [...extensions, developModule({})] }).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 17 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  drawFrame(simulation, renderer)
  const [local, server] = memoryPorts({ origin: 'http://localhost', token: 'session' })
  const stop = serveRemote(renderer, server)
  const client = connectRemote(local)
  try {
    assert.deepEqual(await client.call('plan.order'), { order: plan.order, monitors: entry.monitors })
    const heard: Json[] = []
    client.on('develop.monitors', (sample) => heard.push(sample))
    await client.call('time.pause')
    await client.call('time.step')
    assert.deepEqual(heard, [{ tick: 1, values: { 'score:points': 1 } }])
  } finally {
    stop()
    client.close()
    plan.destroy()
  }
} else console.log(JSON.stringify(entry))
