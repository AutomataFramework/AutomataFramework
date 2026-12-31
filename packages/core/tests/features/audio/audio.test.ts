import { expect, test } from 'bun:test'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { createBuses } from '../../../src/audio-sources/buses.ts'
import { newAudioBusLayout } from '../../../src/audio-content/layout.ts'
import { createAudio } from '../../../src/audio/audio.ts'
import { playMusic } from '../../../src/requests/queue.ts'

test('a layer can rise and return to silence before the audio clock advances', async () => {
  const scheduled: number[] = []
  class RecordingAudio {
    currentTime = 0
    createGain() {
      return {
        connect() {},
        gain: {
          value: 1,
          cancelScheduledValues() {},
          setValueAtTime(value: number) {
            scheduled.push(value)
          },
        },
      }
    }
    createBufferSource() {
      return { playbackRate: { value: 1 }, addEventListener() {}, connect() {}, start() {} }
    }
    async decodeAudioData() {
      return { duration: 1 }
    }
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')
  Object.defineProperty(globalThis, 'AudioContext', { value: RecordingAudio, configurable: true })
  try {
    const audio = createAudio()
    await audio.load('wind', new ArrayBuffer(0))
    const game = testSimulation()
    const ask = (gain: number) => playMusic(game, 'river', { fadeSeconds: 0, layers: [{ sound: 'wind', gain }] })
    ask(0)
    audio.playQueued(game)
    scheduled.length = 0
    ask(0.8)
    ask(0.8)
    ask(0)
    audio.playQueued(game)
    expect(scheduled).toEqual([0.8, 0])
  } finally {
    if (original) Object.defineProperty(globalThis, 'AudioContext', original)
    else Reflect.deleteProperty(globalThis, 'AudioContext')
  }
})

const context = { createGain: () => ({ gain: {}, connect() {} }) } as unknown as BaseAudioContext

test('unchecked layouts without a master or with a cycle use the original buses', () => {
  const layout = newAudioBusLayout()
  const cycle = [
    { id: 'a', label: 'A', to: 'b' },
    { id: 'b', label: 'B', to: 'a' },
  ]
  for (const buses of [layout.buses.slice(1), [...layout.buses, ...cycle]]) {
    const mixer = createBuses(context, { ...layout, buses })
    mixer.settings({ background: 0.25 })
    expect(mixer.output('background').gain.value).toBe(0.25)
    expect(mixer.output('master').gain.value).toBe(1)
    expect(mixer.output('a')).toBe(mixer.output('master'))
  }
})

test('an exact bus wins over a shared setting and ambiguous settings fall back to master', () => {
  const layout = newAudioBusLayout()
  const buses = [...layout.buses, { id: 'rain', label: 'Rain', to: 'master', setting: 'background' }]
  const mixer = createBuses(context, { ...layout, buses })
  mixer.setGain('effects', 0.5)
  expect(mixer.output('effects').gain.value).toBe(0.5)
  expect(mixer.output('background')).toBe(mixer.output('master'))
})

test('simple effects vary their gain while a loop uses the exact level and loop region', async () => {
  const sources: AudioBufferSourceNode[] = []
  const gains: { value: number }[] = []
  const recording = {
    state: 'running',
    currentTime: 0,
    createGain() {
      const gain = { value: 1 }
      gains.push(gain)
      return { gain, connect() {}, disconnect() {} }
    },
    createBufferSource() {
      const node = {
        playbackRate: { value: 1 },
        addEventListener() {},
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
      }
      sources.push(node as unknown as AudioBufferSourceNode)
      return node
    },
    async decodeAudioData() {
      return { duration: 2 }
    },
  }
  const audio = createAudio(undefined, recording as unknown as AudioContext)
  await audio.load('sample', new ArrayBuffer(0))
  await audio.define({
    format: 1,
    kind: 'sound',
    id: 'hit',
    file: 'sample',
    gain: 0.5,
    gainSpread: 0.04,
    loop: { start: 0.25, end: 1.5 },
  })
  audio.play('hit')
  const first = gains.at(-1)!.value
  recording.currentTime = 1
  audio.play('hit')
  const second = gains.at(-1)!.value
  expect(first).not.toBe(second)
  expect([first, second].every((level) => level >= 0.48 && level <= 0.52)).toBe(true)
  audio.play('hit', { loop: true })
  expect(gains.at(-1)!.value).toBe(0.5)
  expect(sources.at(-1)).toMatchObject({ loop: true, loopStart: 0.25, loopEnd: 1.5 })
  audio.dispose()
})
