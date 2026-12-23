import { fixtureStage } from '../../lib/stage.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import {
  type Simulation,
  simulationOf,
  createSimulationHost,
  type Game,
  listenFrom3D,
  newState,
  playSound,
  takeListener3D,
  takeSounds,
} from '@automataframework/core'
import { createAudio } from '@automataframework/core/browser'
import { camera3D } from '../../../src/index.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { heardSounds } from '../../../../shell/src/sound-marks/heard.ts'
import { mixDown, soundPlan } from '../../../../shell/src/sound/mixdown.ts'
import { arrange } from '../../../../shell/src/rings/layout.ts'

const balance = (buffer: AudioBuffer, index: number) =>
  buffer.getChannelData(1)[index]! - buffer.getChannelData(0)[index]!

const ask = (simulation: Simulation, id: string, x: number, y: number, z: number, lift?: 'below') =>
  playSound(simulation, id, { position3D: { x, y, z }, mark: id, loop: true, ...(lift && { lift }) })

export async function checkSound3D() {
  const own = createSimulationHost()
  const stage = await fixtureStage(
    undefined,
    own,
  )({ manifest, parent: document.body, pixelArt: false, read: async () => new Blob() })
  const eye = { x: 2, y: 0, z: 0 }
  let direction = -1
  let override = false
  const game: Game<number> = {
    init: () => 0,
    update: (state) => state,
    draw() {
      camera3D(fixtureRenderer(own), { position3D: { ...eye, x: 10 }, target3D: eye })
      camera3D(fixtureRenderer(own), { position3D: eye, target3D: { ...eye, z: direction * 4 } })
      if (override) listenFrom3D(fixtureRenderer(own), { ...eye, x: 9 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })
    },
  }
  const state = newState(game, { players: 1, seed: 1 }, own)
  const simulation = simulationOf(own)!
  const listeners = [false, true, false].map((value) => {
    override = value
    stage.draw(game, state)
    return takeListener3D(own)
  })
  async function frame(z: number) {
    direction = z
    stage.draw(game, state)
    const recording = new OfflineAudioContext(2, 1024, 48000)
    // An impulse per source at a distinct sample isolates both channels of each sound.
    let sample = 0
    Object.defineProperty(recording, 'decodeAudioData', {
      value: async () => {
        const buffer = recording.createBuffer(1, 1024, 48000)
        buffer.getChannelData(0)[(sample += 128)] = 1
        return buffer
      },
    })
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: function RecordingContext() {
        return recording
      },
    })
    const audio = createAudio()
    const ids = ['left', 'right', 'bell', 'override']
    await Promise.all(ids.map((id) => audio.load(id, new ArrayBuffer(0))))
    ask(simulation, 'left', -3, 0, 0)
    ask(simulation, 'right', 7, 0, 0)
    ask(simulation, 'bell', 2, 5, 5)
    ask(simulation, 'override', 2, 5, 5, 'below')
    const asks = takeSounds(simulation)
    for (const request of asks) if (!('track' in request)) playSound(simulation, request.id, request.options)
    const heard = audio.playQueued(simulation)
    stage.draw(game, state)
    const plan = soundPlan([asks], { master: 1, music: 1, effects: 1, background: 1 }, [takeListener3D(own)])
    const saved = await mixDown(plan, audio.buffer, 1)
    const { cues } = heardSounds()(
      heard.filter((sound) => sound.id === 'bell'),
      eye,
      0,
      (key) => (key === 'soundAbove' ? 'above' : key),
      () => {},
    )
    const mark = arrange(
      {
        bounds: { left: 0, top: 0, right: 400, bottom: 400 },
        x: 200,
        y: 200,
        radius: 100,
        size: 30,
        controls: [],
        measure: () => ({ width: 80, height: 20 }),
        more: (name) => name,
      },
      cues,
    )?.marks[0]
    const buffer = await recording.startRendering()
    return {
      left: balance(buffer, 128),
      savedLeft: balance(saved, 128),
      right: balance(buffer, 256),
      savedRight: balance(saved, 256),
      lift: heard[3]?.lift,
      mark: mark && { x: mark.cx, y: mark.cy, name: mark.name, tag: !!mark.tag },
    }
  }
  const front = await frame(-1)
  const back = await frame(1)
  stage.release()
  return { listeners, front, back }
}
window.checkSound3D = checkSound3D
