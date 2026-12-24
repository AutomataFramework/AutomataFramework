import { test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import {
  type Game,
  contentValue,
  hashState,
  newState,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
} from '@automataframework/core'
import {
  type Scene3D,
  type SceneState3D,
  scene3D,
  sceneKind3D,
  sceneKinds3D,
  resolveScene3D,
  openScene3D,
  changeObject3D,
  writeScene3D,
} from '../../../src/scene.ts'
import { courtyard } from '../../fixtures/scenes/courtyard.ts'

const text = readFileSync(new URL('../../fixtures/scenes/courtyard.json', import.meta.url), 'utf8')
const json = sceneKinds3D.scene3D.schema.parse(JSON.parse(text))
const start = { seed: 12, players: 1 }
function game(file: Scene3D): Game<SceneState3D> {
  return {
    init: () => openScene3D(file),
    update(state) {
      changeObject3D(state.game, 'east', { position3D: { x: 10 + state.tick, y: 1, z: 4 } })
      return state
    },
  }
}
function position(file: Scene3D, id: string, state?: SceneState3D) {
  return Array.from(
    resolveScene3D(file, state)
      .objects.find((item) => item.id === id)!
      .world.subarray(12, 15),
  )
}
test('3D-38 courtyard bytes, traversal and world matrices', () => {
  expect(writeScene3D({ ...courtyard, uid: json.uid })).toBe(text)
  expect(resolveScene3D(courtyard)).toEqual(resolveScene3D(json))
  expect(resolveScene3D(json).objects.map((item) => item.id)).toEqual([
    'floor',
    'box',
    'east',
    'east/post',
    'east/bulb',
    'west',
    'west/post',
    'west/bulb',
    'doorway',
  ])
  expect(position(json, 'box')).toEqual([1, 0, 0])
})
test('3D-39 a saved parent moves the whole instance', () => {
  const hashes = [courtyard, json].map((file) => {
    const state = newState(game(file), start)
    changeObject3D(state.game, 'east', { position3D: { x: 7, y: 2, z: 1 } })
    const loaded = restoreState<SceneState3D>(JSON.parse(JSON.stringify(serialize(state))))
    if (!loaded.ok) throw new Error(loaded.missing)
    expect(position(file, 'east/post', loaded.state.game)).toEqual([7, 2, 1])
    expect(position(file, 'east/bulb', loaded.state.game)).toEqual([7, Math.fround(4.2), 1])
    expect(hashState(loaded.state)).toBe(hashState(state))
    return hashState(loaded.state)
  })
  expect(hashes[0]).toBe(hashes[1])
})
test('3D-40 reloading changes both bulbs except the overridden field', () => {
  const file = structuredClone(json)
  Object.assign(file.prefabs!.lamp!.objects[1]!, { model: 'new', position3D: { x: 0, y: 5, z: 0 } })
  const bulbs = resolveScene3D(file).objects.filter((item) => item.id.endsWith('/bulb'))
  expect(bulbs.map((item) => [item.model, item.position3D?.y])).toEqual([
    ['new', 2.2],
    ['new', 5],
  ])
})
test('nested paths apply inner, outer and saved overrides in order', () => {
  const file = scene3D({
    ...json,
    prefabs: { ...json.prefabs, pair: { objects: [json.objects[2]!] } },
    objects: [{ id: 'pair', prefab: 'pair', overrides: { 'east/bulb': { position3D: { x: 0, y: 0, z: 0 } } } }],
  })
  const loaded = sceneKinds3D.scene3D.schema.parse(JSON.parse(writeScene3D(file)))
  expect(position(loaded, 'pair/east/bulb')).toEqual([3, 0, 0])
  const state = openScene3D(file)
  changeObject3D(state, 'pair/east/bulb', { position3D: { x: 0, y: 9, z: 0 } })
  expect(position(loaded, 'pair/east/bulb', state)).toEqual([3, 9, 0])
})
test('3D-42 forward parents retain identity and world transforms', () => {
  const before = resolveScene3D(json).objects
  const after = resolveScene3D({ ...json, objects: json.objects.toReversed() }).objects
  expect(after[0]?.id).toBe('doorway')
  for (const item of before) expect(after.find((other) => other.id === item.id)).toEqual(item)
})
test('3D-43 a recording made in code replays from either source', () => {
  const recording = recordPlay(game(courtyard), start)
  recording.push([])
  recording.push([])
  const play = recording.finish()
  for (const file of [courtyard, json]) {
    const replay = replayPlay(game(file), play)
    expect(replay.same).toBe(true)
    expect(replay.hash).toBe(play.end.hash)
    expect(position(file, 'east/post', replay.state.game)[0]).toBeGreaterThan(3)
  }
})
test('3D-44 only supplied components are checked and a format is required', () => {
  const schema = sceneKind3D({ components: { body3D: z.strictObject({ mass: z.number() }) } }).schema
  const body = (mass: unknown) => ({ ...json, objects: [{ id: 'player', components: { body3D: { mass } } }] })
  expect(schema.parse(body(2))).toMatchObject(body(2))
  expect(schema.safeParse(body('bad')).success).toBe(false)
  expect(sceneKind3D().schema.safeParse(body(2)).success).toBe(false)
  expect(schema.parse(json)).toEqual(json)
  expect(schema.safeParse({ ...json, format: 1 }).success).toBe(false)
})
test('the packages beside a game never change the order in which its components are written', () => {
  const [body3D, zone3D] = [z.strictObject({ mass: z.number() }), z.strictObject({ name: z.string() })]
  const components = { zone3D: { name: 'gate' }, body3D: { mass: 2 } }
  const written = [
    { zone3D, body3D },
    { body3D, zone3D },
  ].map((known) => {
    const own = sceneKind3D({ components: known })
    return writeScene3D(contentValue(own, { ...json, prefabs: {}, objects: [{ id: 'player', components }] }), own)
  })
  expect(written[0]).toBe(written[1]!)
  expect(written[0]!.indexOf('body3D')).toBeLessThan(written[0]!.indexOf('zone3D'))
})
test('writing omits local defaults but keeps explicit overrides', () => {
  const defaults = {
    position3D: { x: 0, y: 0, z: 0 },
    rotation3D: { x: 0, y: 0, z: 0, w: 1 },
    scale3D: { x: 1, y: 1, z: 1 },
    visible: true,
    tags: [],
  }
  const file = scene3D({
    ...json,
    objects: [{ id: 'lamp', prefab: 'lamp', ...defaults, overrides: { bulb: defaults } }],
  })
  expect(JSON.parse(writeScene3D(file)).objects).toEqual([
    { id: 'lamp', prefab: 'lamp', overrides: { bulb: defaults } },
  ])
})
test('a rotated scaled parent carries a child along its local axis', () => {
  const file = scene3D({
    ...json,
    objects: [
      { id: 'child', parent: 'base', position3D: { x: 1, y: 0, z: 0 } },
      {
        id: 'base',
        position3D: { x: 4, y: 2, z: 3 },
        rotation3D: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
        scale3D: { x: 2, y: 1, z: 1 },
      },
    ],
  })
  expect(position(file, 'child')).toEqual([4, 4, 3])
})
