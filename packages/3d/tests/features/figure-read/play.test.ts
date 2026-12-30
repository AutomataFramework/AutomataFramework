import { expect, test } from 'bun:test'
import {
  createSimulationHost,
  newState,
  hashState,
  serialize,
  snapshot,
  restore,
  restoreState,
  step,
} from '@automataframework/core'
import {
  giveFigures,
  readFigure,
  readGlb,
  rig,
  pose,
  clips,
  stepFigures,
  spawnFigure,
  playClip3D,
} from '../../../src/scene.ts'
import { game } from '../../fixtures/figure-game/game.ts'
import { bendyFigure } from '../../fixtures/figures/bendy.ts'
import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'

const model = checked(readGlb('body.glb', glb(bendy())))
const figure = checked(readFigure(bendyFigure, { body: model }, { body: 'body.glb' }))
const figures = new Map([['bendy', figure]])
test('eye regions locate the eyes on a box head without a nose landmark', () => {
  const { source, binary } = bendy()
  const attributes = source.meshes[0]!.primitives[0]!.attributes
  const count = source.accessors[attributes.POSITION!]!.count
  const positions = model.meshes[0]!.positions
  const regions = Buffer.from(Array.from({ length: count }, (_, index) => (positions[index * 3 + 1] === 1.5 ? 8 : 0)))
  const bufferView = source.bufferViews.push({ buffer: 0, byteOffset: binary.length, byteLength: count }) - 1
  attributes['_REGION'] = source.accessors.push({ bufferView, type: 'SCALAR', count, componentType: 5121 }) - 1
  source.buffers[0]!.byteLength += count
  const body = checked(readGlb('body.glb', glb({ source, binary: Buffer.concat([binary, regions]) })))
  expect(figure.bindEyeHeight).toBeUndefined()
  expect(checked(readFigure(bendyFigure, { body }, {})).bindEyeHeight).toBe(1.5)
})

test('FIG-18 and FIG-19 hand crosses the switch and a mid-wave save continues identically', () => {
  const own = createSimulationHost()
  giveFigures(figures, own)
  let state = newState(game, { players: 1, seed: 1 }, own)
  const advance = (count: number) => {
    for (let i = 0; i < count; i++) state = step(game, state, [])
  }
  advance(10)
  expect(state.game.score).toBe(0)
  const saved = JSON.parse(JSON.stringify(serialize(state)))
  advance(1)
  expect(state.game.score).toBe(1)
  advance(9)
  const hash = hashState(state)
  const loaded = restoreState<{ score: number }>(saved, own)
  if (!loaded.ok) throw new Error(loaded.missing)
  state = loaded.state
  advance(10)
  expect(hashState(state)).toBe(hash)
  own.destroy()
})
test('FIG-19 and FIG-20 replacement, isolation, placement and stale saved joints', () => {
  const first = createSimulationHost(),
    second = createSimulationHost()
  giveFigures(figures, first)
  giveFigures(new Map([['other', { ...figure, id: 'other' }]]), second)
  const original = spawnFigure(first.world, 'bendy', { position3D: { x: 2, y: 0, z: 0 } })
  playClip3D(first.world, original, 'wave', { ticks: 60 })
  original.get(rig)!.joints = ['old']
  original.get(pose)!.matrices = [1]
  const saved = JSON.parse(JSON.stringify(snapshot(first.world)))
  expect(restore(first.world, saved)).toEqual({ ok: true })
  const entity = first.world.queryFirst(rig)!
  stepFigures(first.world)
  expect(entity.get(rig)!.joints).toEqual(figure.rig.joints.map((joint) => joint.name))
  expect(entity.get(pose)!.matrices).toHaveLength(112)
  expect(entity.get(pose)!.root[12]).toBe(2)
  expect(entity.get(clips)!.layers[0]!.ticks).toBe(60)
  for (const replacement of [new Map([['other', figure]]), new Map()]) {
    giveFigures(figures, first)
    giveFigures(replacement, first)
    expect(() => stepFigures(first.world)).toThrow(
      'This game steps the figure "bendy", but it was not loaded. List its figure3D file in automata.json.',
    )
  }
  spawnFigure(second.world, 'other')
  stepFigures(second.world)
  first.destroy()
  second.destroy()
})
test('no clip list keeps every animation under its own name', () => {
  const all = checked(readFigure({ ...bendyFigure, clips: undefined }, { body: model }, { body: 'body.glb' }))
  expect([...all.clips.keys()]).toEqual(['Wave', 'Nod'])
})
