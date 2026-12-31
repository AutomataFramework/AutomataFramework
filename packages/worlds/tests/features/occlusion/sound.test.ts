import { expect, spyOn, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  drawFrame,
  hashState,
  hostOf,
  openRenderer,
  restoreState,
  serialize,
  setSoundOcclusion,
  sharedAtom,
  sharedMap,
  step,
} from '@automataframework/core'
import { createAudio, previewPage } from '@automataframework/core/browser'
import {
  createSectorOcclusionIndex,
  hears,
  sectorSoundOcclusion,
  type SectorOcclusionIndex,
} from '@automataframework/worlds'
import { decode } from './rays.ts'
import { rooms } from './rooms.ts'
import { hall, listener, yard } from './tone.ts'

const store = { ...yard, z: 12 }

test('sector sound halves per wall, treats 2D places as z = 0 and stops at six percent', () => {
  const file = rooms()
  const index = createSectorOcclusionIndex(decode(file).sceneFile)
  const through = sectorSoundOcclusion(index)
  expect(through(yard, { ...yard, z: 5 })).toBe(1)
  expect(through(yard, hall)).toBe(0.5)
  expect(through(yard, store)).toBe(0.25)
  expect(through({ x: 2, y: 1 }, hall)).toBe(0.5)
  expect(through(store, { x: 2, y: 1 })).toBe(0.25)
  const door = file.portals.find(({ id }) => id === 'door')!
  for (let copy = 1; copy < 5; copy++) file.portals.push({ ...door, id: 'door' + copy })
  const stacked = createSectorOcclusionIndex(decode(file).sceneFile)
  expect(stacked.wallsBetween(yard, hall)).toBe(5)
  expect(sectorSoundOcclusion(stacked)(yard, hall)).toBe(0.06)
})

const parameter = () => ({
  value: 1,
  setTargetAtTime() {},
  setValueAtTime(value: number) {
    this.value = value
  },
})
const node = () => ({
  gain: parameter(),
  frequency: parameter(),
  playbackRate: parameter(),
  connect: (output: AudioNode) => output,
  disconnect() {},
  addEventListener() {},
  start() {},
  stop() {},
})

function testAudio() {
  return createAudio(undefined, {
    length: 48000,
    sampleRate: 48000,
    currentTime: 0,
    destination: {},
    createGain: node,
    createBufferSource: node,
    createBiquadFilter: node,
    decodeAudioData: async () => ({ duration: 1 }),
  } as unknown as OfflineAudioContext)
}

test('sound.heard reports the wall product and clears it on the same loop when the port is removed', async () => {
  const engine = createEngine()
  const { plan, content } = await engine.build()
  const audio = testAudio()
  try {
    using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
    await audio.load('bell', new ArrayBuffer(1))
    audio.playQueued(simulation)
    const page = previewPage(hostOf(simulation.state)).audio!
    audio.play('bell', { position3D: hall, volume: 0.75, loop: true }, undefined, listener)
    const clear = page.heard()
    expect(clear[0]!.why.some(({ what }) => what === 'wall')).toBe(false)
    setSoundOcclusion(engine, sectorSoundOcclusion(createSectorOcclusionIndex(decode(rooms()).sceneFile)))
    const report = page.heard()[0]!
    expect(report.why).toContainEqual({ what: 'wall', factor: 0.5 })
    expect(report.loudness).toBe(report.why.reduce((value, part) => value * part.factor, 1))
    setSoundOcclusion(engine, null)
    expect(page.heard()).toEqual(clear)
  } finally {
    audio.dispose()
    plan.destroy()
  }
})

test('doors, partitions and restores update a live loop before drawing without changing hashes or hearing', async () => {
  const world = decode(rooms())
  const doors = sharedMap('doors', world.blockers.closed)
  const broken = sharedAtom('broken', [] as string[])
  async function run(enabled: boolean) {
    const engine = createEngine().shared(doors, broken)
    const audio = testAudio()
    let visible = false
    let readWall: () => number | undefined
    let drawnWall: number | undefined
    engine.systems({
      onPrepare: [
        world.prepareOcclusion(
          (view) => ({ closed: view.shared(doors).get(), broken: view.shared(broken).get() }),
          (index) => {
            visible = index.visible(yard, hall)
          },
          enabled ? engine : undefined,
        ),
      ],
      onDraw: [
        () => {
          drawnWall = readWall()
        },
      ],
    })
    const { plan, content } = await engine.build()
    try {
      using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
      using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
      await audio.load('bell', new ArrayBuffer(1))
      audio.playQueued(simulation)
      const page = previewPage(hostOf(simulation.state)).audio!
      audio.play('bell', { position3D: hall, loop: true }, undefined, listener)
      readWall = () => page.heard()[0]!.why.find(({ what }) => what === 'wall')?.factor
      const hashes: string[] = []
      function frame(factor: number) {
        drawFrame(simulation, renderer, simulation.state.tick * 20)
        hashes.push(hashState(simulation))
        expect(drawnWall).toBe(enabled && factor < 1 ? factor : undefined)
        expect(hears({ sight: () => null }, yard, hall, 4)).toBe(true)
      }
      function door(closed: boolean) {
        simulation.shared(doors).setKey('door', closed)
        step(simulation, [])
        frame(closed ? 0.5 : 1)
        expect(visible).toBe(!closed)
      }
      frame(0.5)
      door(false)
      door(true)
      const saved = structuredClone(serialize(simulation))
      door(false)
      expect(restoreState(saved, simulation).ok).toBe(true)
      expect(simulation.shared(doors).get().door).toBe(true)
      frame(0.5)
      expect(visible).toBe(false)
      audio.play('bell', { position3D: store, loop: true }, undefined, listener)
      frame(0.25)
      simulation.shared(broken).set(['panel'])
      step(simulation, [])
      frame(0.5)
      return hashes
    } finally {
      audio.dispose()
      plan.destroy()
    }
  }
  expect(await run(true)).toEqual(await run(false))
})

test('a shared engine refreshes a live loop when switching runs and skips unchanged draws', async () => {
  const world = decode(rooms())
  const doors = sharedMap('doors', world.blockers.closed)
  const engine = createEngine().shared(doors)
  const frames: SectorOcclusionIndex[] = []
  engine.systems({
    onPrepare: [
      world.prepareOcclusion(
        (view) => ({ closed: view.shared(doors).get(), broken: [] }),
        (index) => frames.push(index),
        engine,
      ),
    ],
  })
  const { plan, content } = await engine.build()
  const audio = testAudio()
  try {
    using closed = createSimulation(plan, content, { players: 1, seed: 1 })
    using open = createSimulation(plan, content, { players: 1, seed: 2 })
    using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
    open.shared(doors).setKey('door', false)
    await audio.load('bell', new ArrayBuffer(1))
    audio.playQueued(closed)
    const page = previewPage(hostOf(closed.state)).audio!
    audio.play('bell', { position3D: hall, loop: true }, undefined, listener)
    const wall = () => page.heard()[0]!.why.find(({ what }) => what === 'wall')
    drawFrame(closed, renderer, 0)
    expect(wall()).toEqual({ what: 'wall', factor: 0.5 })
    const queries = spyOn(frames[0]!, 'wallsBetween')
    drawFrame(open, renderer, 20)
    expect(wall()).toBeUndefined()
    drawFrame(closed, renderer, 40)
    expect(wall()).toEqual({ what: 'wall', factor: 0.5 })
    expect(queries).toHaveBeenCalledTimes(1)
    drawFrame(closed, renderer, 60)
    expect(queries).toHaveBeenCalledTimes(1)
  } finally {
    audio.dispose()
    plan.destroy()
  }
})
