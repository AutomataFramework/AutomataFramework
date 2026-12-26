import { createEngine, createSimulation, step } from '@automataframework/core'
import { createAudio } from '@automataframework/core/browser'
import { directorModule, type MusicFile } from '@automataframework/extensions/director'

export async function playScore(music: MusicFile) {
  const director = directorModule({
    director: { format: 1, id: 'story', kind: 'director', phases: [{ id: 'free' }] },
    music,
    worldState: {
      format: 1,
      kind: 'worldState',
      id: 'river',
      qualities: [{ id: 'trust', label: 'Trust', type: 'number', start: 40 }],
    },
    sequences: [
      {
        id: 'cross',
        format: 3,
        kind: 'sequence',
        steps: [
          { id: 'first', type: 'call', name: 'music', params: { state: 'crossing', fadeSeconds: 0 } },
          { id: 'stay', type: 'wait', ticks: 1 },
          { id: 'next', type: 'call', name: 'music', params: { state: 'home', fadeSeconds: 0.2 } },
          { id: 'hold', type: 'wait', ticks: 1 },
          { id: 'back', type: 'call', name: 'music', params: { state: 'crossing', resume: true, fadeSeconds: 0 } },
        ],
      },
    ],
  })
  const { plan, content } = await createEngine().add(director).build()
  using game = createSimulation(plan, content, { players: 1, seed: 42 })
  const audio = createAudio()
  audio.mute(true)
  await audio.define({
    kind: 'sound',
    format: 1,
    id: 'harbour-wind',
    voice: { wave: 'sine', hertz: { from: 120, to: 120 }, seconds: { attack: 0, hold: 5, release: 0 } },
  })
  const offsets: number[] = []
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (when, offset = 0) {
    offsets.push(offset)
    start.call(this, when, offset)
  }
  const until = (time: number) =>
    new Promise<void>((resolve) => {
      function check() {
        if (audio.state().time >= time) resolve()
        else requestAnimationFrame(check)
      }
      check()
    })
  function advance() {
    step(game, [])
    audio.playQueued(game)
    return audio.state()
  }
  director.sequences.start(game, 'cross')
  const began = advance()
  await until(began.time + 0.25)
  advance()
  const changed = advance()
  await until(changed.time + 0.1)
  const middle = audio.state().tracks.music
  await until(changed.time + 0.25)
  advance()
  const back = advance()
  AudioBufferSourceNode.prototype.start = start
  return { middle, end: back.tracks.music, offset: offsets.at(-1), elapsed: changed.time - began.time }
}
