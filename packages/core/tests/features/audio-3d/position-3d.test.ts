import { testRenderer } from '../../../../../tests/lib/renderer.ts'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  createSimulationHost,
  listenFrom2D,
  listenFrom3D,
  takeListener3D,
  hasListener,
  placeSound3D,
  playSound,
  recordPlay,
  hashState,
  drawFrame,
  takeListener2D,
} from '../../../src/index.ts'

const position3D = { x: 0, y: 0, z: 0 }
const forward = { x: 0, y: 0, z: -1 }
const up3D = { x: 0, y: 1, z: 0 }
const listener = { position3D, forward3D: forward, up3D }
const place = (x: number, y = 0, z = 0) => placeSound3D({ x, y, z }, listener)
const listen = (renderer: import('../../../src/index.ts').Renderer) => listenFrom3D(renderer, position3D, forward, up3D)

test('CAM-45 stereo and distance use metres', () => {
  expect([place(5), place(-5), place(0, 0, -5), place(0)].map((sound) => sound.pan)).toEqual([0.8, -0.8, 0, 0])
  expect([2, 30, 16].map((x) => place(x).gain)).toEqual([1, 0, 0.5])
  expect(placeSound3D({ x: 5, y: 0, z: 0 }, listener, { near: 3, far: 7 }).gain).toBe(0.5)
})
test('CAM-46 bearings follow the ring and lift starts beyond thirty degrees', () => {
  expect(place(5).bearing).toBeCloseTo(0, 9)
  expect(place(0, 0, 5).bearing).toBeCloseTo(Math.PI / 2, 9)
  expect(Math.abs(place(-5).bearing)).toBeCloseTo(Math.PI, 9)
  expect(place(0, 0, -5).bearing).toBeCloseTo(-Math.PI / 2, 9)
  expect(place(1, 1).lift).toBe('above')
  expect(place(1, -1).lift).toBe('below')
  expect(place(1, Math.tan(Math.PI / 9))).not.toHaveProperty('lift')
})
const hashes = async (draw: typeof listen) => {
  const own = createSimulationHost()
  const renderer = await testRenderer(own)
  const game: Game<number> = {
    init: () => 0,
    update(state, _inputs, simulation) {
      playSound(simulation, 'bell', { position3D: { ...position3D, x: state.tick } })
      state.game++
      return state
    },
    draw: () => draw(renderer),
  }
  const recording = recordPlay(game, { players: 1, seed: 4 }, undefined, own)
  const ticks = Array.from({ length: 30 }, () => {
    const state = recording.push([])
    drawFrame(game, state)
    takeListener3D(own)
    takeListener2D(own)
    return hashState(state)
  })
  expect(recording.finish().end.hash).toBe(ticks.at(-1)!)
  return ticks
}

test('CAM-47 recorded ticks have the same hashes with either listener or neither', async () => {
  const silent = await hashes(() => {})
  expect(await hashes(listen)).toEqual(silent)
  expect(await hashes((renderer) => listenFrom3D(renderer, position3D, forward, up3D, { head: true }))).toEqual(silent)
  expect(await hashes((renderer) => listenFrom2D(renderer, { x: 0, y: 0 }, 100))).toEqual(silent)
})
test('CAM-48 each context gives its listener once', async () => {
  const own = createSimulationHost()
  expect(hasListener(own)).toBe(false)
  listen(await testRenderer(own))
  expect(hasListener(own)).toBe(true)
  expect(takeListener3D(createSimulationHost())).toBeUndefined()
  expect(takeListener3D(own)).toEqual(listener)
  listenFrom3D(await testRenderer(own), position3D, forward, up3D, { head: true })
  expect(takeListener3D(own)).toEqual({ ...listener, head: true })
  expect(hasListener(own)).toBe(false)
  expect(takeListener3D(own)).toBeUndefined()
})

test('CAM-46 a game lift overrides the computed lift in queued marks', async () => {
  const { createAudio } = await import('../../../src/audio/audio.ts')
  const original = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')
  class RecordingAudio {
    state = 'running'
    currentTime = 0
    createGain() {
      return { gain: { value: 1 }, connect() {} }
    }
    createBufferSource() {
      return { playbackRate: { value: 1 }, connect() {}, addEventListener() {}, start() {} }
    }
    async decodeAudioData() {
      return { duration: 1 }
    }
  }
  Object.defineProperty(globalThis, 'AudioContext', { value: RecordingAudio, configurable: true })
  try {
    const audio = createAudio()
    await audio.load('bell', new ArrayBuffer(0))
    const own = createSimulationHost()
    const renderer = await testRenderer(own)
    listen(renderer)
    playSound(testSimulation(own), 'bell', { position3D: { x: 0, y: 5, z: 5 }, mark: 'bell', lift: 'below' })
    expect(audio.playQueued(testSimulation(own))[0]).toMatchObject({ lift: 'below', facing: 0, bearing: Math.PI / 2 })
    expect(hasListener(own)).toBe(false)
  } finally {
    if (original) Object.defineProperty(globalThis, 'AudioContext', original)
    else Reflect.deleteProperty(globalThis, 'AudioContext')
  }
})
