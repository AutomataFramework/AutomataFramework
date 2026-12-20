import { expect, test } from 'bun:test'
import {
  createContext,
  provide,
  release,
  newState,
  hashState,
  serialize,
  snapshot,
  restore,
  restoreState,
  step,
} from '@automataframework/core'
import {
  giveFigures3D,
  readFigure3D,
  readGlb3D,
  rig3D,
  pose3D,
  clips3D,
  stepFigures3D,
  spawnFigure3D,
  playClip3D,
} from '../../../src/scene.ts'
import { game } from '../../fixtures/figure-game/game.ts'
import { bendyFigure } from '../../fixtures/figures/bendy.ts'
import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'

const model = checked(readGlb3D('body.glb', glb(bendy())))
const figure = checked(readFigure3D(bendyFigure, { body: model }, { body: 'body.glb' }))
const figures = new Map([['bendy', figure]])
test('FIG-18 and FIG-19 hand crosses the switch and a mid-wave save continues identically', () => {
  const own = createContext()
  giveFigures3D(figures, own)
  provide(own, () => {
    let state = newState(game, { players: 1, seed: 1 })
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
    const loaded = restoreState<{ score: number }>(saved)
    if (!loaded.ok) throw new Error(loaded.missing)
    state = loaded.state
    advance(10)
    expect(hashState(state)).toBe(hash)
  })
  release(own)
})
test('FIG-19 and FIG-20 replacement, isolation, placement and stale saved joints', () => {
  const first = createContext(),
    second = createContext()
  giveFigures3D(figures, first)
  giveFigures3D(new Map([['other', { ...figure, id: 'other' }]]), second)
  provide(first, () => {
    const original = spawnFigure3D(first.world, 'bendy', { position3D: { x: 2, y: 0, z: 0 } })
    playClip3D(original, 'wave', { ticks: 60 })
    original.get(rig3D)!.joints = ['old']
    original.get(pose3D)!.matrices = [1]
    const saved = JSON.parse(JSON.stringify(snapshot(first.world)))
    expect(restore(first.world, saved)).toEqual({ ok: true })
    const entity = first.world.queryFirst(rig3D)!
    stepFigures3D(first.world)
    expect(entity.get(rig3D)!.joints).toEqual(figure.rig.joints.map((joint) => joint.name))
    expect(entity.get(pose3D)!.matrices).toHaveLength(112)
    expect(entity.get(pose3D)!.root[12]).toBe(2)
    expect(entity.get(clips3D)!.layers[0]!.ticks).toBe(60)
    for (const replacement of [new Map([['other', figure]]), new Map()]) {
      giveFigures3D(figures)
      giveFigures3D(replacement)
      expect(() => stepFigures3D(first.world)).toThrow(
        'This game steps the figure "bendy", but it was not loaded. List its figure3D file in automata.json.',
      )
    }
  })
  provide(second, () => {
    spawnFigure3D(second.world, 'other')
    stepFigures3D(second.world)
  })
  release(first)
  release(second)
})
test('no clip list keeps every animation under its own name', () => {
  const all = checked(readFigure3D({ ...bendyFigure, clips: undefined }, { body: model }, { body: 'body.glb' }))
  expect([...all.clips.keys()]).toEqual(['Wave', 'Nod'])
})
