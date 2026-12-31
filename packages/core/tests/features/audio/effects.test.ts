import { expect, test } from 'bun:test'
import {
  type AudioBusEffect,
  audioBusLayout,
  createEngine,
  createSimulation,
  createSimulationHost,
  hashState,
  hostOf,
  newAudioBusLayout,
  playSound,
  setSoundOcclusion,
} from '../../../src/index.ts'
import { previewPage } from '../../../src/preview-ports/types.ts'
import { createAudio } from '../../../src/audio/audio.ts'
import { doppler } from '../../../src/audio/effects/doppler.ts'

const duck = { id: 'speech', type: 'duck', by: 'voice', amount: 0.5, attack: 0.01, release: 0.1 } as const
const stages: AudioBusEffect[] = [
  { id: 'tone', type: 'equaliser', low: 3, mid: -2, high: 1 },
  { id: 'cutoff', type: 'lowPass', frequency: 2500 },
  { id: 'space', type: 'reverb', impulse: 'hall', wet: 0.25 },
  duck,
]
function layout(effects?: AudioBusEffect[]) {
  return {
    ...newAudioBusLayout(),
    buses: [
      { id: 'master', label: 'Master' },
      { id: 'voice', label: 'Voice', to: 'master' },
      { id: 'music', label: 'Music', to: 'master', effects },
    ],
  }
}

const valid = (effects: unknown[]) => audioBusLayout.schema.safeParse(layout(effects as AudioBusEffect[])).success
const parameter = () => ({
  value: 1,
  targets: [] as number[][],
  setTargetAtTime(value: number, time: number, constant: number) {
    this.targets.push([value, time, constant])
  },
  setValueAtTime(value: number) {
    this.value = value
  },
})

test('bus effects reject excess stages, invalid ranges and missing or downstream triggers', () => {
  expect(valid(stages)).toBe(true)
  expect(valid([...stages, { ...duck, id: 'extra' }])).toBe(false)
  for (const effect of [
    { ...stages[0], low: 25 },
    { ...stages[1], frequency: 0 },
    { ...stages[1], frequency: 21000 },
    { ...stages[2], wet: 1.01 },
    { ...stages[2], impulse: '' },
    { ...duck, by: 'absent' },
    { ...duck, by: 'music' },
    { ...duck, by: 'master' },
    { ...duck, amount: -1 },
    { ...duck, attack: -1 },
    { ...duck, release: Infinity },
    { ...duck, release: 11 },
  ])
    expect(valid([effect])).toBe(false)
})

test('effect ids must be unique within a bus, even across different effect types', () => {
  expect(valid([duck, { ...stages[1], id: duck.id }])).toBe(false)
  expect(valid([duck, { ...duck, id: 'second' }])).toBe(true)
})

test('Doppler falls back to normal pitch and stationary motion for invalid inputs', () => {
  for (const rate of [NaN, Infinity, -Infinity, 0, -1]) expect(doppler(rate, 0)).toBe(1)
  for (const speed of [NaN, Infinity, -Infinity]) {
    expect(doppler(1.25, speed)).toBe(1.25)
    expect(doppler(3, speed)).toBe(2)
    expect(doppler(0.1, speed)).toBe(0.5)
  }
})

function recordingNode(type: string) {
  const outputs: unknown[] = []
  const ended: (() => void)[] = []
  const node = {
    type,
    outputs,
    curve: null as Float32Array | null,
    gain: parameter(),
    frequency: parameter(),
    buffer: null as AudioBuffer | null,
    playbackRate: parameter(),
    positionX: parameter(),
    positionY: parameter(),
    positionZ: parameter(),
    pan: parameter(),
    connect(target: unknown) {
      outputs.push(target)
      return target
    },
    disconnect() {
      outputs.length = 0
    },
    addEventListener(event: string, listener: () => void) {
      if (event === 'ended') ended.push(listener)
    },
    finish() {
      for (const listener of ended) listener()
    },
    start() {},
    stop() {},
  }
  return node
}

function graph() {
  const nodes: ReturnType<typeof recordingNode>[] = []
  function make(type: string) {
    const node = recordingNode(type)
    nodes.push(node)
    return node
  }
  const decays: number[] = []
  const context = {
    length: 48000,
    currentTime: 0,
    sampleRate: 48000,
    destination: 'speakers',
    createGain: () => make('gain'),
    createBiquadFilter: () => make('filter'),
    createConvolver: () => make('convolver'),
    createIIRFilter: (_feedforward: number[], feedback: number[]) => {
      decays.push(-feedback[1]!)
      return make('smooth')
    },
    createWaveShaper: () => make('shape'),
    createPanner: () => {
      const node = make('head')
      Reflect.deleteProperty(node, 'pan')
      return node
    },
    createStereoPanner: () => make('stereo'),
    createBufferSource: () => make('source'),
    decodeAudioData: async () => ({ duration: 1 }),
  }
  return {
    nodes,
    decays,
    context,
    open: (effects?: AudioBusEffect[]) => createAudio(layout(effects), context as unknown as OfflineAudioContext),
  }
}

test('a layout without effects connects exactly one gain per bus', () => {
  const { open, nodes } = graph()
  const audio = open()
  expect(nodes.map((node) => node.type)).toEqual(['gain', 'gain', 'gain'])
  expect(nodes.map((node) => node.outputs)).toEqual([['speakers'], [nodes[0]], [nodes[0]]])
  audio.dispose()
  expect(nodes.every((node) => !node.outputs.length)).toBe(true)
})

test('ordered filters feed dry and wet paths and a sidechain from the named bus', async () => {
  const { open, nodes } = graph()
  const audio = open(stages)
  expect(nodes.slice(3, 7).map((node) => [node.type, node.gain.value, node.frequency.value])).toEqual([
    ['lowshelf', 3, 250],
    ['peaking', -2, 1000],
    ['highshelf', 1, 4000],
    ['lowpass', 0, 2500],
  ])
  for (let index = 2; index < 6; index++) expect(nodes[index]!.outputs[0]).toBe(nodes[index + 1])
  const [dry, wet, mix, convolver, volume, rectify, limit, release, attack] = nodes.slice(7)
  expect(nodes[6]!.outputs).toEqual([dry, convolver])
  expect(dry!.gain.value).toBe(1)
  await audio.load('hall', new ArrayBuffer(1))
  expect(convolver!.buffer).toBe(audio.buffer('hall')!)
  expect([dry!.gain.value, wet!.gain.value]).toEqual([0.75, 0.25])
  expect(convolver!.outputs[0]).toBe(wet)
  expect(dry!.outputs[0]).toBe(mix)
  expect(wet!.outputs[0]).toBe(mix)
  expect(mix!.outputs[0]).toBe(volume)
  expect(nodes[1]!.outputs).toContain(rectify)
  expect(rectify!.outputs[0]).toBe(release)
  expect(release!.outputs[0]).toBe(limit)
  expect(limit!.outputs[0]).toBe(attack)
  expect(attack!.outputs[0]).toBe(volume!.gain)
  expect(volume!.outputs[0]).toBe(nodes[0])
  audio.dispose()
  expect(nodes.every((node) => !node.outputs.length)).toBe(true)
})

test('unvalidated bus effects keep Web Audio parameters finite and in range', async () => {
  const { open, nodes, decays, context } = graph()
  const audio = open([
    { id: 'tone', type: 'equaliser', low: -30, mid: NaN, high: 30 },
    { id: 'cutoff', type: 'lowPass', frequency: Infinity },
    { id: 'space', type: 'reverb', impulse: 'hall', wet: 1.5 },
    { ...duck, amount: 2, release: 50, attack: -1 },
  ])
  await audio.load('hall', new ArrayBuffer(1))
  expect(nodes.slice(3, 6).map((node) => node.gain.value)).toEqual([-24, 0, 24])
  expect(nodes[6]!.frequency.value).toBe(context.sampleRate / 2)
  expect(nodes.slice(7, 9).map((node) => node.gain.value)).toEqual([0, 1])
  expect(Math.min(...nodes[13]!.curve!)).toBe(-1)
  expect(decays).toEqual([Math.exp(-1 / (context.sampleRate * 10))])
  audio.dispose()
})

test('invalid smoothing times bypass filters and invalid mixes leave the signal dry', async () => {
  const { open, nodes, decays } = graph()
  const audio = open([
    { id: 'cutoff', type: 'lowPass', frequency: -10 },
    { id: 'space', type: 'reverb', impulse: 'hall', wet: NaN },
    { ...duck, amount: NaN, release: Infinity, attack: NaN },
  ])
  await audio.load('hall', new ArrayBuffer(1))
  expect(nodes[3]!.frequency.value).toBe(20)
  expect(nodes.slice(4, 6).map((node) => node.gain.value)).toEqual([1, 0])
  expect(nodes.at(-1)!.curve!.every((value) => value === 0)).toBe(true)
  expect(decays).toEqual([])
  audio.dispose()
})

const listener = { position3D: { x: 0, y: 0, z: 0 }, forward3D: { x: 1, y: 0, z: 0 }, up3D: { x: 0, y: 1, z: 0 } }

test('a spatial loop starts at a safe pitch before its first velocity sample', async () => {
  const { open, nodes } = graph()
  const audio = open()
  await audio.load('bell', new ArrayBuffer(1))
  const position3D = { x: 1, y: 0, z: 0 }
  audio.play('bell', { loop: true, position3D, playbackRate: NaN }, undefined, listener)
  expect(nodes.find((node) => node.type === 'source')!.playbackRate.value).toBe(1)
  audio.dispose()
})

test('same-time loop updates keep the last timed position and smooth explicit velocity immediately', async () => {
  const { open, nodes, context } = graph()
  const audio = open()
  await audio.load('bell', new ArrayBuffer(1))
  const move = (x: number, speed?: number) =>
    audio.play(
      'bell',
      {
        loop: true,
        position3D: { x, y: 0, z: 0 },
        ...(speed !== undefined && { velocity3D: { x: speed, y: 0, z: 0 } }),
      },
      undefined,
      listener,
    )
  move(1)
  const rate = nodes.find((node) => node.type === 'source')!.playbackRate
  move(3)
  expect(rate.targets).toEqual([])
  move(4, -500)
  expect(rate.targets).toEqual([[2, 0, 0.05]])
  expect(rate.value).toBe(1)
  context.currentTime = 0.1
  move(4)
  expect(rate.targets[1]).toEqual([343 / 373, 0.1, 0.05])
  expect(rate.value).toBe(1)
  audio.dispose()
})

test('head panning follows the listener and moving loops clamp Doppler without changing cues', async () => {
  const { open, nodes, context } = graph()
  const audio = open()
  await audio.load('bell', new ArrayBuffer(1))
  const move = (z: number, head = true) =>
    audio.play('bell', { loop: true, position3D: { x: 0, y: 1, z }, mark: 'Bell' }, undefined, { ...listener, head })
  const host = createSimulationHost()
  audio.playQueued(undefined, host)
  const heard = move(1)
  const report = previewPage(host).audio!.heard()
  expect(report).toHaveLength(1)
  const source = nodes.find((node) => node.type === 'source')!
  const panner = nodes.find((node) => node.type === 'head')!
  expect(panner).toMatchObject({
    panningModel: 'HRTF',
    rolloffFactor: 0,
    positionX: { value: 1 },
    positionY: { value: 1 },
  })
  context.currentTime = 0.01
  move(20)
  expect(source.playbackRate.targets).toEqual([[0.5, 0.01, 0.05]])
  expect(source.playbackRate.value).toBe(1)
  context.currentTime = 0.02
  move(1)
  expect(source.playbackRate.targets[1]).toEqual([2, 0.02, 0.05])
  context.currentTime = 0.03
  move(1)
  expect(source.playbackRate.targets[2]).toEqual([1, 0.03, 0.05])
  expect(source.playbackRate.value).toBe(1)
  expect(move(1, false)).toEqual(heard)
  expect(nodes.at(-1)?.type).toBe('stereo')
  expect(previewPage(host).audio!.heard()).toEqual(report)
  audio.dispose()
})

test('mute silences a master reverb even while the impulse rings', () => {
  const { context, nodes } = graph()
  const master = { id: 'master', label: 'Master', effects: [stages[2]!] }
  const audio = createAudio({ ...newAudioBusLayout(), buses: [master] }, context as unknown as OfflineAudioContext)
  const output = nodes.find((node) => node.outputs.includes('speakers'))!
  audio.setGain('master', 0.4)
  audio.mute(true)
  expect(output.gain.value).toBe(0)
  audio.mute(false)
  expect(output.gain.value).toBe(0.4)
  audio.dispose()
  expect(nodes.every((node) => !node.outputs.length)).toBe(true)
})

test('one wall halves a positioned voice and moving the source or preview ear updates the same filter', async () => {
  const engine = createEngine()
  setSoundOcclusion(engine, (ear, sound) => (sound.x - ear.x) / 4)
  const { plan, content } = await engine.build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const host = hostOf(simulation.state)
  const { open, nodes } = graph()
  const audio = open()
  await audio.load('bell', new ArrayBuffer(1))
  const move = (x: number) => {
    host.listener3D = listener
    playSound(simulation, 'bell', { position3D: { x, y: 0, z: 0 }, loop: true, volume: 0.75 })
    audio.playQueued(simulation)
  }
  move(2)
  const page = previewPage(host).audio!
  const read = () => page.heard()[0]!
  const report = read()
  expect(report.why).toContainEqual({ what: 'wall', factor: 0.5 })
  expect(report.loudness).toBe(report.why.reduce((value, part) => value * part.factor, 1))
  expect(report.loudness).toBe(0.375)
  const source = nodes.find((node) => node.type === 'source')!
  const filter = nodes.find((node) => node.type === 'lowpass')!
  const volume = nodes.find((node) => node === filter.outputs[0])!
  const cutoff = filter.frequency.value
  expect(source.outputs).toEqual([filter])
  expect(volume.gain.value).toBe(0.5)
  move(1)
  expect(volume.gain.value).toBe(0.25)
  expect(filter.frequency.value).toBeLessThan(cutoff)
  const session = page.open(simulation)
  session.moveEar({ x: 2, y: 0, z: 0 })
  expect(read().why).toContainEqual({ what: 'wall', factor: 0 })
  expect(volume.gain.value).toBe(0)
  session.close()
  expect(volume.gain.value).toBe(0.25)
  host.listener3D = { ...listener, position3D: { x: -1, y: 0, z: 0 } }
  audio.playQueued(simulation)
  expect(filter.frequency.value).toBe(cutoff)
  expect(volume.gain.value).toBe(0.5)
  move(8)
  expect(read().why.some(({ what }) => what === 'wall')).toBe(false)
  expect(filter.outputs).toEqual([])
  expect(volume.outputs).toEqual([])
  audio.dispose()
})

test('clearing a wall restores the original graph on a live loop and preserves the simulation hash', async () => {
  const engine = createEngine()
  const { plan, content } = await engine.build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  const host = hostOf(simulation.state)
  const { open, nodes } = graph()
  const audio = open()
  await audio.load('bell', new ArrayBuffer(1))
  audio.playQueued(simulation)
  const sound = { x: 1, y: 0, z: 0 }
  audio.play('bell', { loop: true, position3D: sound }, undefined, listener)
  const page = previewPage(host).audio!
  const before = page.heard()
  expect(before[0]!.why.some(({ what }) => what === 'wall')).toBe(false)
  expect(nodes.slice(3).map((node) => node.type)).toEqual(['source', 'gain', 'stereo'])
  const outputs = nodes.map((node) => [...node.outputs])
  const hash = hashState(simulation)
  setSoundOcclusion(engine, () => -0)
  const wall = page.heard()[0]!.why.find(({ what }) => what === 'wall')!
  expect(Object.is(wall.factor, 0)).toBe(true)
  expect(page.heard()[0]!.loudness).toBe(0)
  expect(hashState(simulation)).toBe(hash)
  setSoundOcclusion(engine, null)
  expect(page.heard()).toEqual(before)
  expect(nodes.map((node) => node.outputs)).toEqual([...outputs, [], []])
  setSoundOcclusion(engine, () => NaN)
  expect(page.heard()).toEqual(before)
  audio.dispose()
})

test('a positioned scheduled clip uses only its own engine wall port', async () => {
  const engine = createEngine()
  const other = createEngine()
  const built = await engine.build()
  using simulation = createSimulation(built.plan, built.content, { players: 1, seed: 3 })
  const host = hostOf(simulation.state)
  const { open, nodes } = graph()
  const audio = open()
  await audio.load('bell', new ArrayBuffer(1))
  await audio.define({
    kind: 'sound',
    format: 1,
    id: 'chime',
    source: { type: 'randomizer', pool: [{ id: 'one', sound: 'bell' }] },
  })
  setSoundOcclusion(engine, () => 0.5)
  setSoundOcclusion(other, () => 0)
  host.listener2D = { position2D: { x: 0, y: 0 }, width: 100 }
  playSound(simulation, 'chime', { position2D: { x: 1, y: 0 } })
  playSound(simulation, 'bell')
  audio.playQueued(simulation)
  expect(
    previewPage(host)
      .audio!.heard()
      .map(({ loudness }) => loudness),
  ).toEqual([0.5, 1])
  expect(nodes.filter((node) => node.type === 'lowpass')).toHaveLength(1)
  audio.dispose()
  expect(nodes.find((node) => node.type === 'lowpass')!.outputs).toEqual([])
})

test('later playlist cycles use the last listener even after a tick without one', async () => {
  const engine = createEngine()
  setSoundOcclusion(engine, (ear) => ear.x)
  const { plan, content } = await engine.build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 4 })
  const host = hostOf(simulation.state)
  const { open, nodes, context } = graph()
  Reflect.deleteProperty(context, 'length')
  const audio = open()
  await audio.load('bell', new ArrayBuffer(1))
  const sounds = [
    { id: 'one', sound: 'bell' },
    { id: 'two', sound: 'bell' },
  ]
  await audio.define({
    kind: 'sound',
    format: 1,
    id: 'bells',
    source: { type: 'playlist', order: 'sequence', sounds },
  })
  host.listener2D = { position2D: { x: 0.25, y: 0 }, width: 100 }
  playSound(simulation, 'bells', { loop: true, position2D: { x: 1, y: 0 } })
  audio.playQueued(simulation)
  host.listener2D = { position2D: { x: 0.5, y: 0 }, width: 100 }
  audio.playQueued(simulation)
  audio.playQueued(simulation)
  const before = nodes.length
  nodes.find((node) => node.type === 'source')!.finish()
  const filter = nodes.slice(before).find((node) => node.type === 'lowpass')!
  expect(filter.frequency.value).toBe(6000)
  audio.dispose()
})
