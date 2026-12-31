import { coarseBakeProfile } from '../src/environment/build.ts'
import { afterEach, expect, test } from 'bun:test'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { decodeShards } from '@automataframework/3d/scene'
import * as core from '@automataframework/core'
import * as physics from '../../physics/src/index.ts'
import { physicsGame } from '../../examples-3d/physics/src/game.ts'
import { buildEnvironment, prepareAsset, writePng } from '../src/index.ts'
import { placementCommands } from '../src/asset-place/place.ts'
import { writeWav } from '../src/codecs/wav.ts'
const source = join(import.meta.dir, '../../examples-3d/physics')
const roots: string[] = []
afterEach(() => {
  for (const cwd of roots.splice(0)) rmSync(cwd, { recursive: true, force: true })
})
function setup() {
  const cwd = mkdtempSync(join(tmpdir(), 'cargo-'))
  roots.push(cwd)
  for (const name of ['public/content', 'public/automata.json', 'public/models', 'SOURCE.md'])
    cpSync(join(source, name), join(cwd, name), { recursive: true })
  const file = join(cwd, 'public/content/room.json')
  const room = () => JSON.parse(readFileSync(file, 'utf8'))
  const run = (verb: string, value: unknown = {}) =>
    placementCommands.find((c) => c.tool === 'asset_' + verb)!.run(value, { cwd, say() {} })
  return { cwd, run, room, file }
}
test('place on slopes and protect walls and holes', async () => {
  const { run, room, file } = setup()
  const plan = room()
  plan.assets = []
  Object.assign(plan.sectors[0], {
    floorSlope2D: [0.25, 0.1],
    holes2D: [
      [
        [2, 5],
        [2, 7],
        [4, 7],
        [4, 5],
      ],
    ],
  })
  writeFileSync(file, JSON.stringify(plan))
  const place = (options: object) => run('place', { id: 'crate', plan: 'room', sector: 'bay', ...options })
  expect((await place({ at: '6,8', turn: '30' })).ok).toBe(true)
  expect(room().assets[0]).toMatchObject({ position3D: [6, 2, 8], turn: 30, camera: 'props' })
  expect((await place({})).ok).toBe(true)
  expect(room().assets[1].position2D).toEqual([6, 10])
  const before = readFileSync(file)
  const invalid = [
    { x: -1 },
    { x: 0.2 },
    { at: [3, 6] },
    { at: [4.2, 6] },
    { surface: 'splat' },
    { id: 'missing' },
    { sector: 'void' },
  ]
  expect((await Promise.all(invalid.map(place))).every((result) => !result.ok)).toBe(true)
  expect(readFileSync(file)).toEqual(before)
  const broken = room()
  broken.assets[0].asset = 'missing'
  writeFileSync(file, JSON.stringify(broken))
  expect((await place({})).ok).toBe(false)
})
test('list prepared pictures, models and sounds with ledger clearance and uses', async () => {
  const { cwd, run } = setup()
  mkdirSync(join(cwd, 'intake'))
  const options = { origin: 'made by hand', clearance: '2026-12-21 cleared for use' }
  writeFileSync(join(cwd, 'intake/sign.png'), writePng({ width: 4, height: 4, pixels: new Uint8Array(64).fill(255) }))
  await prepareAsset(cwd, { ...options, id: 'sign', file: 'intake/sign.png', class: 'albedo' })
  const samples = Float32Array.from({ length: 44100 }, (_, i) => 0.5 * Math.sin(i / 7))
  writeFileSync(join(cwd, 'intake/ring.wav'), writeWav({ sampleRate: 44100, channels: [samples] }))
  await prepareAsset(cwd, { ...options, id: 'ring', file: 'intake/ring.wav', class: 'emitter' })
  const list = async () => {
    const result = await run('list')
    if (!result.ok) throw Error(result.problems[0]!.message)
    return JSON.parse(result.value[0]!)
  }
  expect(await list()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: 'crate', uses: ['room/bay', 'room/dock'] }),
      expect.objectContaining({ id: 'sign', class: 'albedo', clearance: options.clearance }),
      expect.objectContaining({ id: 'ring', class: 'emitter', clearance: options.clearance }),
    ]),
  )
  rmSync(join(cwd, 'SOURCE.md'))
  expect((await list()).every((item: { clearance: string | null }) => item.clearance === null)).toBe(true)
})
test('seeded crate and barrel stacks settle identically on both floors', async () => {
  const { cwd } = setup()
  expect(buildEnvironment(cwd, 'room', coarseBakeProfile).ok).toBe(true)
  const { bodies } = JSON.parse(readFileSync(join(cwd, 'public/built/room/colliders.json'), 'utf8'))
  const engine = await physics.loadPhysics3D()
  function play() {
    const own = core.createSimulationHost()
    try {
      const game = physicsGame(
        engine,
        bodies,
        JSON.parse(readFileSync(join(cwd, 'public/built/room/assets.json'), 'utf8')),
      )
      let state = core.newState(game, { players: 1, seed: 7 }, own)
      for (let tick = 0; tick < 4 * core.ticksPerSecond; tick++) state = core.step(game, state, [])
      const positions = Array.from({ length: 6 }, (_, i) => physics.bodyPosition3D(own, 'load' + i))
      for (const [index, y] of [0, 0, 0.55, 0.55, 1, 1.55].entries()) expect(positions[index]!.y).toBeCloseTo(y, 1)
      return { positions, hash: core.hashState(state) }
    } finally {
      own.destroy()
    }
  }
  expect(play()).toEqual(play())
}, 30000)

test('reject a crate whose footprint surrounds the entire sector', async () => {
  const { run, room, file } = setup()
  const plan = room()
  plan.assets = []
  plan.openings = []
  plan.sectors = [
    {
      ...plan.sectors[0],
      loop2D: [
        [0, 0],
        [0.5, 0],
        [0.5, 0.5],
        [0, 0.5],
      ],
    },
  ]
  writeFileSync(file, JSON.stringify(plan))
  const result = await run('place', { id: 'crate', plan: 'room', sector: 'bay', turn: 30 })
  expect(result.ok).toBe(false)
  expect(room().assets).toEqual([])
})

test('the plan cuts a placed asset in world coordinates even without a scene file', () => {
  const { cwd, room, file } = setup()
  const plan = room()
  plan.assets[0].components = { fracture3D: { cells: 8, seed: 42, inside: 'wood' } }
  writeFileSync(file, JSON.stringify(plan))
  expect(buildEnvironment(cwd, 'room', coarseBakeProfile)).toEqual({ ok: true, value: ['room'] })
  const shards = decodeShards(readFileSync(join(cwd, 'public/built/room/shards.crate-1.bin')))
  expect(shards).toHaveLength(8)
  const volume = shards.reduce((sum, cell) => sum + cell.volume, 0)
  expect(shards.reduce((sum, cell) => sum + cell.centre.x * cell.volume, 0) / volume).toBeCloseTo(5, 4)
  expect(shards.reduce((sum, cell) => sum + cell.centre.z * cell.volume, 0) / volume).toBeCloseTo(4.1, 4)
})
