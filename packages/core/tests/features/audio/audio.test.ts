import { expect, test } from 'bun:test'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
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
      return { connect() {}, start() {} }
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
