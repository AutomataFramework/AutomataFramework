import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { createSimulationHost, type Game, gameTick, hashState, newState, step } from '@automataframework/core'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import { foliage } from '../src/scene/placed/foliage.ts'
import { sectorsSchema } from '../src/scene/sectors/sectors.ts'
import { passes } from '../src/appearance/passes.ts'
import { modern, vintage, vintageLowPixel, vintageHighPixel } from '../src/look.ts'
import { grassBlade } from '../src/foliage/grass/blades.ts'
import { loadMeadow, meadows } from '../src/foliage/grass/meadow.ts'
import { placements } from '../src/foliage/instances.ts'
import { scatter, type Patch } from '../src/foliage/scatter.ts'
import { windFrame } from '../src/look/weather/uniforms.ts'

const seed = 2147483647
const plants = { model: 'grass', density: 64, seed }
function square(side: number): Patch {
  return {
    floor: 0,
    loop2D: [
      [0, 0],
      [side, 0],
      [side, side],
      [0, side],
    ],
    components: { foliage3D: foliage.parse(plants) },
  }
}

test('a sector can opt into plants without changing an unplanted plan', () => {
  const plan = sectorsSchema.parse(example)
  expect(JSON.stringify(plan)).toBe(JSON.stringify(example))
  const first = plan.sectors[0]!
  const planted = { ...first, components: { foliage3D: plants } }
  expect(sectorsSchema.parse({ ...plan, sectors: [planted] }).sectors[0]!.components?.foliage3D).toEqual({
    ...plants,
    sway: 0.5,
  })
  expect(foliage.parse({ ...plants, density: 0, seed: 0, sway: 0 }).sway).toBe(0)
  expect(foliage.parse({ ...plants, density: 0.25, sway: 1 }).sway).toBe(1)
  for (const change of [
    { model: '' },
    { density: -1 },
    { density: 65 },
    { seed: -1 },
    { seed: 1.1 },
    { seed: seed + 1 },
    { sway: -0.1 },
    { sway: 1.1 },
    { collider: true },
  ])
    expect(foliage.safeParse({ ...plants, ...change }).success).toBe(false)
})

test('a grass image leaves the built-in blade available', async () => {
  const state = {}
  const plan = sectorsSchema.parse(example)
  plan.sectors[0]!.components = { foliage3D: foliage.parse(plants) }
  await loadMeadow(
    [state],
    {
      content: [{ kind: plan.kind, id: plan.id, path: 'field.json' }],
      assets: [{ id: 'grass', kind: 'image', path: 'grass.png' }],
    },
    async () => new Blob([JSON.stringify(plan)]),
    () => {
      throw Error('An image cannot supply a mesh')
    },
  )
  expect(meadows.get(state)!.parts({ asset: 'grass', surface: 'mesh' })).toEqual([grassBlade()])
})

for (const [tier, cap] of [
  ['low', 2000],
  ['medium', 10000],
  ['high', 40000],
  ['ultra', 200000],
] as const)
  test(tier + ' shares one blade limit across sectors', () => {
    const schema = passes.unwrap().shape[tier]
    for (const preset of [modern, vintage, vintageLowPixel, vintageHighPixel])
      expect(preset.passes[tier].grassBlades).toBe(0)
    expect(schema.parse({ grassBlades: cap }).grassBlades).toBe(cap)
    for (const grassBlades of [-1, 0.5, cap + 1]) expect(schema.safeParse({ grassBlades }).success).toBe(false)
    const patches = [square(2), square(60), square(3)]
    expect(placements(patches, tier, 0)).toEqual([])
    expect(placements(patches, tier, cap + 1).map(({ instances }) => instances.length / 16)).toEqual([256, cap - 256])
  })

test('scatter follows slopes, leaves holes empty and agrees byte for byte across runtimes', () => {
  const patch: Patch = {
    ...square(4),
    floorSlope2D: [0.5, -0.25],
    holes2D: [
      [
        [1, 1],
        [1, 3],
        [3, 3],
        [3, 1],
      ],
    ],
  }
  const rows = scatter(patch, 2000)
  expect(rows.length).toBe(12 * 64 * 16)
  for (let start = 0; start < rows.length; start += 16) {
    const x = rows[start + 3]!,
      z = rows[start + 11]!
    expect(x > 1 && x < 3 && z > 1 && z < 3).toBe(false)
    expect(rows[start + 7]).toBeCloseTo(x * 0.5 - z * 0.25, 5)
  }
  const file = new URL('../src/foliage/scatter.ts', import.meta.url).href
  const source =
    'import { scatter } from ' +
    JSON.stringify(file) +
    ';process.stdout.write(Buffer.from(scatter(' +
    JSON.stringify(patch) +
    ',2000).buffer))'
  expect(execFileSync('node', ['--input-type=module', '-e', source])).toEqual(Buffer.from(rows.buffer))
})

test('reducing motion stops wind and opening a meadow leaves the tick and state hash alone', () => {
  const wind = { direction: 45, speed: 8 }
  expect(windFrame(wind, 2, false).speed).toBe(8)
  expect(windFrame(wind, 2, true).speed).toBe(0)
  const game: Game<{ patch: Patch }> = { init: () => ({ patch: square(3) }), update: (value) => value }
  function play(grassBlades: number) {
    let state = newState(game, { players: 1, seed: 3 }, createSimulationHost())
    const hashes = []
    for (let tick = 1; tick <= 3; tick++) {
      placements([state.game.patch], 'low', grassBlades)
      state = step(game, state, [{ down: [], sticks: {} }])
      expect(gameTick(state)).toBe(tick)
      hashes.push(hashState(state))
    }
    return hashes
  }
  expect(play(2000)).toEqual(play(0))
})
