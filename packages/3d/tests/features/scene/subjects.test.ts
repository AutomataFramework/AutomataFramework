import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  createSimulation,
  defineGame,
  engineFor,
  findSubject,
  length3D,
  placeSubject,
  position2D,
  restoreState,
  serialize,
  step,
  subtract3D,
  type Vector3D,
  subjectName,
} from '@automataframework/core'
import { changeObject3D, module3D, placeOf3D, plainLook3D, scene3D } from '../../../src/index.ts'
import { attachedTo3D } from '../../../src/figure-content/sockets.ts'

const courtyard = readFileSync(new URL('../../fixtures/scenes/courtyard.json', import.meta.url))
const manifest = {
  format: 1,
  id: 'game',
  name: 'Game',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  content: [{ id: 'courtyard', kind: 'scene3D', path: 'content/courtyard.json' }],
  assets: [{ id: 'crate', kind: 'model3D', path: 'crate.glb' }],
}
async function running(scene = 'courtyard', file: Uint8Array = new Uint8Array(courtyard)) {
  const read = async (path: string) =>
    path === 'automata.json' ? new TextEncoder().encode(JSON.stringify(manifest)) : file
  const game = defineGame({ modules: [module3D({ scene, looks: [plainLook3D()] })] })
  const { plan, content } = await engineFor(game).build({ read })
  return createSimulation(plan, content, { players: 1, seed: 5 })
}

test('a thing of the scene is found by its path or its name, where this run left it', async () => {
  using simulation = await running()
  const at = (name: string) => findSubject(simulation, name)!.place as Vector3D
  const floor = findSubject(simulation, 'floor')
  expect(floor).toEqual({ key: 'scene3D:courtyard/floor', place: { x: 0, y: 0, z: 0 } })
  expect(at('box')).toEqual({ x: 1, y: 0, z: 0 })
  const { key } = findSubject(simulation, 'east/bulb')!
  expect(findSubject(simulation, 'bulbs')).toBeUndefined()
  expect(() => findSubject(simulation, 'bulb')).toThrow('Use a path such as "east/bulb"')
  const before = serialize(simulation)
  expect(before.shared).toBeUndefined()

  const place = { x: 1.1, y: 2.2, z: 3.3 }
  placeSubject(simulation, 'floor', place)
  expect(() => placeSubject(simulation, 'floor', { x: 1, y: 2 })).toThrow('stands in 3D')
  expect(findSubject(simulation, 'floor')).toEqual({ ...floor!, place })
  placeSubject(simulation, 'east/bulb', { x: 4, y: 5, z: 6 })
  expect(length3D(subtract3D(at('east/bulb'), { x: 4, y: 5, z: 6 }))).toBeLessThan(1e-5)

  const saved = structuredClone(serialize(simulation))
  expect(Object.keys(saved.shared!)).toEqual(['sceneChanges3D'])
  placeSubject(simulation, 'floor', { x: 0, y: 0, z: 0 })
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(at('floor')).toEqual(place)
  expect(findSubject(simulation, 'east/bulb')!.key).toBe(key)
  expect(restoreState(before, simulation).ok).toBe(true)
  expect(findSubject(simulation, 'floor')).toEqual(floor!)
})

test('placing a thing whose parent is flat names both', async () => {
  const file = JSON.parse(courtyard.toString())
  file.objects.find(({ id }: { id: string }) => id === 'floor').scale3D = { x: 1e-50, y: 1, z: 1 }
  using simulation = await running('courtyard', new TextEncoder().encode(JSON.stringify(file)))
  expect(() => placeSubject(simulation, 'box', { x: 1, y: 2, z: 3 })).toThrow(
    '"box" cannot be placed, because its parent "floor" is flat.',
  )
})

test('entities come before things of the scene, and a built room has none', async () => {
  using simulation = await running()
  simulation.spawn(position2D, subjectName({ name: 'box' }))
  expect(findSubject(simulation, 'box')?.key).toBe('entity:name:box')
  using built = await running('hall')
  expect(findSubject(built, 'box')).toBeUndefined()
})

test('module3D lists attachTo3D, which a save keeps', async () => {
  using simulation = await running()
  simulation.spawn(attachedTo3D(simulation.spawn()))
  step(simulation, [])
  const saved = serialize(simulation)
  expect(saved.entities).toEqual([{}, { attachTo3D: [0] }])
  expect(restoreState(saved, simulation).ok).toBe(true)
  expect(serialize(simulation)).toEqual(saved)
})

test('placeOf3D says where the file puts a thing, parents and prefabs included', async () => {
  using simulation = await running()
  const scene = simulation.content(scene3D, 'courtyard')
  for (const name of ['floor', 'box', 'east/bulb'])
    expect(placeOf3D(scene, name)).toEqual(findSubject(simulation, name)!.place as Vector3D)
  placeSubject(simulation, 'box', { x: 9, y: 9, z: 9 })
  expect(placeOf3D(scene, 'box')).toEqual({ x: 1, y: 0, z: 0 })
  expect(() => placeOf3D(scene, 'flor')).toThrow(
    'The scene "courtyard" has nothing called "flor". Closest names: "floor".',
  )
  expect(() => placeOf3D(scene, 'bulb')).toThrow('Use a path such as "east/bulb"')
})

test('changeObject3D changes a thing of the running scene, and a save keeps it', async () => {
  using simulation = await running()
  changeObject3D(simulation, 'floor', { position3D: { x: 1, y: 2, z: 3 } })
  changeObject3D(simulation, 'floor', { visible: false })
  expect(findSubject(simulation, 'floor')?.place).toEqual({ x: 1, y: 2, z: 3 })
  expect(serialize(simulation).shared).toEqual({
    sceneChanges3D: { floor: { position3D: { x: 1, y: 2, z: 3 }, visible: false } },
  })
  expect(() => changeObject3D(simulation, 'flor', {})).toThrow('Closest names: "floor".')
  const { plan, content } = await engineFor(defineGame({ modules: [module3D({ looks: [plainLook3D()] })] })).build()
  using unnamed = createSimulation(plan, content, { players: 1, seed: 5 })
  expect(() => changeObject3D(unnamed, 'floor', {})).toThrow("module3D({ scene: 'yard' })")
})

test('the scene and the simulation find the same object inside a file prefab', async () => {
  const lamp = {
    kind: 'prefab3D' as const,
    format: 1,
    id: 'lamp',
    objects: [{ id: 'bulb', position3D: { x: 1, y: 2, z: 3 } }],
  }
  const scene = {
    kind: 'scene3D' as const,
    format: 2,
    id: 'street',
    objects: [{ id: 'east', prefab: 'lamp', overrides: { bulb: { position3D: { y: 7 } } } }],
  }
  const content = [lamp, scene].map(({ kind, id }) => ({ kind, id, path: 'content/' + id + '.json' }))
  const files = new Map([
    ['automata.json', { ...manifest, assets: [], content }],
    ['content/lamp.json', lamp],
    ['content/street.json', scene],
  ] as [string, object][])
  const read = async (path: string) => new TextEncoder().encode(JSON.stringify(files.get(path)))
  const game = defineGame({ modules: [module3D({ scene: 'street', looks: [plainLook3D()] })] })
  const built = await engineFor(game).build({ read })
  using simulation = createSimulation(built.plan, built.content, { players: 1, seed: 5 })
  expect(placeOf3D(scene, 'east/bulb', { lamp })).toEqual({ x: 1, y: 7, z: 3 })
  expect(findSubject(simulation, 'east/bulb')?.place).toEqual({ x: 1, y: 7, z: 3 })
})
