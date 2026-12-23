import { createSimulationHost } from '@automataframework/core'
import { fixtureStage } from '../../lib/stage.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, mock, test } from 'bun:test'
import {
  type Game,
  hint,
  hitMark,
  marker,
  newState,
  pagePoint2D,
  playSound,
  recordPlay,
  replayPlay,
  takeFeedback,
  takeHints,
  takeMarkers,
  takeSounds,
  viewOf,
} from '@automataframework/core'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { camera3D } from '../../../src/index.ts'
import { thingsOf } from '../../../../shell/src/hint-layout/things.ts'
import { markerSpots } from '../../../../shell/src/action-hints/markers.ts'
import { heardSounds } from '../../../../shell/src/sound-marks/heard.ts'
import { centerOf } from '../../../../shell/src/sound-marks/center.ts'

mock.module('../../../src/stage/open.ts', () => ({ openBackend3D: referenceBackend3D }))

const position3D = { x: 1, y: 0, z: -5 }
test('3D-34 the last drawn camera projects through the stage, including hidden points', async () => {
  const parent = { getBoundingClientRect: () => ({ left: 12, top: 20 }) } as HTMLElement
  const canvas = { style: {} } as HTMLCanvasElement
  using own = createSimulationHost()
  const stage = await fixtureStage(
    undefined,
    own,
  )({ manifest, parent, canvas, pixelArt: false, read: async () => new Blob() })
  stage.fit(640, 360)
  expect(stage.project3D(position3D)).toEqual({ x: 160, y: 90, visible: false })
  const game: Game<number> = {
    init: () => 0,
    update: (state) => state,
    draw: () =>
      camera3D(fixtureRenderer(own), {
        position3D: { x: 0, y: 0, z: 0 },
        target3D: { x: 0, y: 0, z: -1 },
        fieldOfView: 90,
        far: 10,
      }),
  }
  stage.draw(game, newState(game, { players: 1, seed: 1 }, own))
  for (const [x, y, z, across, down, visible] of [
    [1, 0, -5, 178, 90, true],
    [-20, 0, -5, 0, 90, false],
    [20, 0, -5, 320, 90, false],
    [0, 10, -5, 160, 0, false],
    [0, -10, -5, 160, 180, false],
    [2, 0, -20, 169, 90, false],
    [-1, 0, 1, 0, 90, false],
    [1, 0, 1, 320, 90, false],
    [0, 0, 0, 160, 180, false],
    [0, 0, -0.01, 160, 90, false],
    [16, 4, -1, 320, 50, false],
  ] as const) {
    const point = stage.project3D({ x, y, z })
    expect(point.visible).toBe(visible)
    expect(point.x).toBeCloseTo(across)
    expect(point.y).toBeCloseTo(down)
  }
  expect(stage.toPage({ x: 1, y: 2 })).toEqual({ x: 14, y: 24, visible: true })
  const reach = thingsOf([
    { label: 'open', at: position3D, box: { width: 2, height: 1 } },
    { label: 'look', at: { ...position3D, z: 1 } },
  ])
  expect(reach.things).toHaveLength(2)
  const picture = { left: 0, top: 0, right: 640, bottom: 360 }
  const spots = markerSpots(reach, stage.toPage, parent.getBoundingClientRect(), 22, picture, [])
  expect(spots).toEqual([{ index: 0, x: 356, y: 180, bounds: { left: 320, right: 392, top: 162, bottom: 198 } }])
  const { point } = centerOf({ x: 12, y: 20, width: 640, height: 360 } as DOMRect, { x: 160, y: 90 }, stage)
  const heard = heardSounds()(
    [{ id: 'bell', mark: 'bell', position3D: { x: -1, y: 0, z: 1 }, pan: 0, gain: 1, near: false, seconds: 1 }],
    point,
    0,
    (name) => name,
    () => {},
  )
  expect(heard.cues[0]?.angle).toBeCloseTo(Math.PI)
  stage.release()
})

function play(one: Game<number>, own = createSimulationHost()) {
  const recording = recordPlay(one, { players: 1, seed: 17 }, { game: 'box', build: 'one' }, own)
  recording.push([{ down: [], sticks: {} }])
  return recording.finish()
}

test('3D-37 presentation queues leave the play and replay hash alone', () => {
  const game: Game<number> = {
    init: () => 0,
    update(state) {
      state.game++
      return state
    },
  }
  const marked: Game<number> = {
    ...game,
    update(state, inputs, simulation) {
      hint(simulation, { at: position3D, label: 'open' })
      marker(simulation, { kind: 'goal', position3D })
      hitMark(simulation, position3D)
      playSound(simulation, 'bell', { position3D, mark: 'bell' })
      return game.update(state, inputs, simulation)
    },
  }
  const plain = play(game)
  using own = createSimulationHost()
  expect(play(marked, own)).toEqual(plain)
  expect(takeHints(testSimulation(own))[0]?.at).toEqual(position3D)
  expect(takeMarkers(testSimulation(own))[0]?.position3D).toEqual(position3D)
  expect(takeFeedback(testSimulation(own))).toContainEqual({ type: 'hit', position3D })
  expect(takeSounds(testSimulation(own))).toContainEqual({ id: 'bell', options: { position3D, mark: 'bell' } })
  expect(replayPlay(marked, plain).same).toBe(true)
})

test('3D-37 the flat stage hides a world point at the page origin of the game', () => {
  const box = { width: 800, height: 360 }
  const shown = viewOf({
    size: manifest.size,
    box,
    keep: { ...box, left: 0, top: 0 },
    grows: 'both',
    wholeSteps: false,
  })
  const parent = { left: 25, top: 12 }
  expect(pagePoint2D(position3D, shown, parent)).toEqual({
    ...pagePoint2D({ x: 0, y: 0 }, shown, parent),
    visible: false,
  })
})
