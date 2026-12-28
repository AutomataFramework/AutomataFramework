// Spec A §7.4. Exercise the same project storage, Remote and replay contracts as an editor.
import { clips, pose, rig } from '@automataframework/3d/scene'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  animationPlayback,
  type Inputs,
  type Json,
  type Transaction,
  type ReferenceGraph,
  type Play,
  type RemoteClient,
  type Start,
  type ContentFiles,
  hashState,
  newState,
  step,
  simulationOf,
  openRenderer,
  connectRemote,
  memoryPorts,
  serveRemote,
  referenceGraph,
  invertTransaction,
  runReload,
  recordPlay,
  replayPlay,
  syncHash,
} from '@automataframework/core'
import { bodyPosition3D } from '@automataframework/physics'
import { attached } from '../packages/core/src/develop/module.ts'
import { games } from './lib/headless-games.ts'
import { openProject, placement, projects } from './lib/example-project.ts'

const recorded: Record<string, string[]> = JSON.parse(
  readFileSync(join(import.meta.dir, 'characterization/states.snap'), 'utf8'),
)
const shell = 'shell/tests/fixtures/test-game'
const names = new Map([...games, shell].map((name) => ['packages/' + name + '/public', name]))
const keyOf = (name: string) =>
  name === shell ? 'shell' : name.replace('examples-3d/', '').replace('create-automata/template', 'starter')
const folders = projects(join(import.meta.dir, '..')).toSorted()

test('every discovered project has a headless game and a recorded play', () => {
  expect(folders.length).toBeGreaterThanOrEqual(17)
  expect(folders).toEqual([...names.keys()].toSorted())
  expect([...names.values()].map(keyOf).toSorted()).toEqual(Object.keys(recorded).toSorted())
})

type Project = Awaited<ReturnType<typeof openProject>>
type Running = Awaited<ReturnType<Project['start']>>
const inputs: Inputs[] = Array.from({ length: 12 }, (_, tick) => [
  { down: tick === 2 ? ['jump'] : [], sticks: { move: tick < 8 ? [0.6, 0.8] : [0, 0] } },
])

async function inspect({ call }: RemoteClient, { plan, manifest }: Running, project: Project) {
  expect(await call('plan.order')).toMatchObject({ order: plan.order })
  expect(await call('plan.kinds')).toEqual(
    Array.from(plan.kinds.values(), ({ name, path, format }) => ({ name, path, format })),
  )
  const actions = (await call('plan.actions')) as { name: string }[]
  expect(actions.map((action) => action.name)).toEqual([...plan.actions.keys()])
  const files = (await call('content.read')) as Record<string, Json>
  expect(Object.keys(files).toSorted()).toEqual(
    ['automata.json', ...manifest.content.map((row) => row.path)].toSorted(),
  )
  const graph = (await call('content.graph')) as ReferenceGraph
  const expected = referenceGraph(new Map(Object.entries(files)), project.kinds)
  expect(graph.edges).toEqual(expected.edges)
  expect(graph.edges.filter((edge) => !edge.found)).toEqual([])
  expect(graph.nodes.map((node) => node.file)).toEqual(expected.nodes.map((node) => node.file))
}

async function moveAndUndo(project: Project, name: string, start: Start) {
  const { files, port } = project
  const move = placement(files)
  const edit: Transaction = { id: 'move', author: 'player', base: 0, label: 'Move one thing', ops: [move.op] }
  const undo = invertTransaction(edit, 'undo', 1)
  const redo = { ...edit, id: 'redo', base: 2 }
  using running = await project.start()
  const { game, host, plan } = running
  let state = newState(game, start, host)
  const simulation = simulationOf(host)!
  using renderer = await openRenderer(plan, { host, parent: {} as HTMLElement })
  // developModule normally attaches the simulation during the first frame. There is no GPU here.
  host.parts.set(attached, host)
  const session = { origin: 'http://localhost', token: 'example' }
  const [local, server] = memoryPorts(session, session)
  const stop = serveRemote(renderer, server)
  const client = connectRemote(local)
  async function submit(transaction: Transaction, x: number) {
    expect(await port.submit(transaction)).toEqual({ ok: true, revision: transaction.base + 1 })
    const result =
      transaction === undo ? await client.call('content.undo') : await client.call('content.submit', transaction)
    expect(result).toMatchObject({ ok: true, changed: [move.op.file] })
    if (name === shell) runReload(game, state, [move.id])
    state = step(game, state, inputs[0]!)
    expect(move.live(simulation)).toBe(x)
    const current = await port.open(name)
    expect(await client.call('content.read', move.op.file)).toEqual(current.files.get(move.op.file)!)
    return current.files
  }
  try {
    await inspect(client, running, project)
    expect(move.live(simulation)).toBe(move.x)
    const moved = await submit(edit, move.next)
    expect(await submit(undo, move.x)).toEqual(files)
    const redone = await submit(redo, move.next)
    expect(redone).toEqual(moved)
    return { edit, redone }
  } finally {
    client.close()
    stop()
  }
}

async function reopen(project: Project, name: string, redone: ContentFiles, start: Start) {
  const bytes = await project.saved(redone)
  await project.port.close()
  const reopened = await project.open()
  try {
    const saved = await reopened.open(name)
    expect(saved.revision).toBe(3)
    expect(syncHash(saved.files)).toBe(syncHash(redone))
    expect(await project.saved(saved.files)).toEqual(bytes)
    using running = await project.start(saved.files)
    newState(running.game, start, running.host)
    const simulation = simulationOf(running.host)!
    const move = placement(project.files)
    expect(move.live(simulation)).toBe(move.next)
    if (name === 'sample-3d') expect(bodyPosition3D(simulation, 'keeper').x).toBeCloseTo(move.next)
  } finally {
    await reopened.close()
  }
}

async function plays(project: Project, key: string, start: Start, edit: Transaction) {
  async function record(edited: boolean) {
    using running = await project.start()
    const recording = recordPlay(running.game, start, undefined, running.host)
    if (edited) expect(recording.edit(edit)).toMatchObject({ ok: true })
    const hashes = [recording.finish().end.hash, ...inputs.map((input) => hashState(recording.push(input)))]
    if (!edited) expect(hashes).toEqual(recorded[key]!)
    return recording.finish()
  }
  async function replay(play: Play) {
    using running = await project.start()
    const result = replayPlay(running.game, play, running.host)
    expect(result.same).toBe(true)
    return result.hash
  }
  const original = await record(false)
  expect(await replay(original)).toBe(recorded[key]!.at(-1)!)
  const edited = await record(true)
  expect(edited.edits).toHaveLength(1)
  expect(await replay(edited)).toBe(await replay(edited))
  if (
    [
      'starter',
      'starter-3d',
      'shell',
      'camera',
      'orbit',
      'capsule',
      'pose',
      'looks',
      'modern',
      'props',
      'sectors',
      'troupe',
    ].includes(key)
  )
    expect(edited.end.hash).not.toBe(original.end.hash)
}

test.each(folders)(
  '%s opens, moves one thing, reopens and replays',
  async (folder) => {
    const name = names.get(folder)!
    const start = { players: 1, seed: 20261222, ...(name === shell ? { episode: 'one' } : {}) }
    await using project = await openProject(name)
    const { edit, redone } = await moveAndUndo(project, name, start)
    await reopen(project, name, redone, start)
    await plays(project, keyOf(name), start, edit)
  },
  60000,
)

test('the figure route moves both rigs from walking through a blend into running', async () => {
  const previous = location.search
  location.search = '?motion=route'
  try {
    await using project = await openProject('examples-3d/figure')
    using running = await project.start()
    const state = newState(running.game, { players: 1, seed: 1 }, running.host)
    const simulation = simulationOf(running.host)!
    const movers = [...simulation.query(rig, pose, clips)].filter((actor) => actor.has(animationPlayback))
    expect(movers).toHaveLength(8)
    const frames = new Map<number, number[]>()
    for (let tick = 1; tick <= 240; tick++) {
      step(running.game, state, [{ down: [], sticks: {} }])
      if (![1, 120, 240].includes(tick)) continue
      for (const actor of movers) {
        const samples = actor.get(clips)!.layers[0]!.samples!
        const weight = samples.find((sample) => sample.clip === 'run')!.weight
        expect(weight).toBeCloseTo(tick === 1 ? 0 : tick === 120 ? 0.5 : 1, 1)
        const { matrices, root } = actor.get(pose)!
        expect(root[14]).toBeGreaterThan((tick - 1) / 60)
        const rotations = matrices.filter((_, index) => index % 16 < 12)
        expect(rotations).not.toEqual(frames.get(actor))
        frames.set(actor, rotations)
      }
    }
  } finally {
    location.search = previous
  }
}, 30000)
