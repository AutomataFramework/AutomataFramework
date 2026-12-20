import { type Game, listenFrom3D, newState, playSound, takeListener3D } from '@automataframework/core'
import { createAudio } from '@automataframework/core/browser'
import { camera3D, openStage3D } from '../../../src/index.ts'
import { manifest } from '../../fixtures/blockout/game.ts'
import { heardSounds } from '../../../../shell/src/features/heard-sounds/heard.ts'
import { arrange } from '../../../../shell/src/features/ring-layout/layout.ts'

const ask = (id: string, x: number, y: number, z: number, lift?: 'below') =>
  playSound(id, { position3D: { x, y, z }, mark: id, loop: true, ...(lift && { lift }) })

export async function checkSound3D() {
  const stage = await openStage3D()({ manifest, parent: document.body, pixelArt: false, read: async () => new Blob() })
  const eye = { x: 2, y: 0, z: 0 }
  let direction = -1
  let override = false
  const game: Game<number> = {
    init: () => 0,
    update: (state) => state,
    draw() {
      camera3D({ position3D: { ...eye, x: 10 }, target3D: eye })
      camera3D({ position3D: eye, target3D: { ...eye, z: direction * 4 } })
      if (override) listenFrom3D({ ...eye, x: 9 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })
    },
  }
  const state = newState(game, { players: 1, seed: 1 })
  const listeners = [false, true, false].map((value) => {
    override = value
    stage.draw(game, state)
    return takeListener3D()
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
    ask('left', -3, 0, 0)
    ask('right', 7, 0, 0)
    ask('bell', 2, 5, 5)
    ask('override', 2, 5, 5, 'below')
    const heard = audio.playQueued()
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
    const balance = (index: number) => buffer.getChannelData(1)[index]! - buffer.getChannelData(0)[index]!
    return {
      left: balance(128),
      right: balance(256),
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
