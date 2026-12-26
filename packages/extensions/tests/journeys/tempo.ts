import {
  createEngine,
  createSimulation,
  hashState,
  playMusic,
  playSound,
  setQuality,
  step,
  type MusicTransition,
} from '@automataframework/core'
import { createAudio } from '@automataframework/core/browser'
import { directorModule } from '@automataframework/extensions/director'

const rate = 8000
const tempo = { beatsPerMinute: 120, beatsPerBar: 4 }
const clips = [
  { id: 'low', sound: 'quiet' },
  { id: 'high', sound: 'loud' },
]
async function setup(seconds: number, transitions?: MusicTransition[]) {
  const director = directorModule({
    director: { format: 1, kind: 'director', id: 'story', phases: [{ id: 'free' }] },
    music: {
      format: 1,
      kind: 'music',
      id: 'score',
      fadeSeconds: 0,
      states: clips.map(({ id, sound }) => ({ id, layers: [{ id: 'layer', sound }] })),
      ...(transitions && { tempo, transitions }),
    },
  })
  const { plan, content } = await createEngine().add(director).build()
  const game = createSimulation(plan, content, { players: 1, seed: 42 })
  const context = new OfflineAudioContext(1, seconds * rate, rate)
  const audio = createAudio(undefined, context)
  const base = { kind: 'sound', format: 1 } as const
  async function voice(id: string, level: number, hold: number) {
    await audio.define({
      ...base,
      id,
      voice: { wave: 'sine', hertz: { from: 240, to: 240 }, seconds: { attack: 0, hold, release: 0 } },
    })
    const data = audio.buffer(id)!.getChannelData(0)
    data.fill(level)
    return data
  }
  const flush = () => {
    const before = hashState(game)
    audio.playQueued(game)
    if (hashState(game) !== before) throw Error('Playback changed game state')
  }
  return { director, game, context, audio, base, voice, flush }
}

export async function stems() {
  const { director, game, context, audio, base, voice, flush } = await setup(61)
  const [left, right] = await Promise.all([voice('left', 0, 1), voice('right', 0, 1)])
  for (let index = 0; index < rate; index++) {
    left[index] = (((index * 73) % 257) - 128) / 256
    right[index] = -left[index]!
  }
  await audio.define({
    ...base,
    id: 'pair',
    source: {
      type: 'synchronized',
      stems: [
        { id: 'first', sound: 'left', gain: 0.25 },
        { id: 'second', sound: 'right', gain: 0.5, quality: 'danger', from: 2, to: 6 },
      ],
    },
  })
  const memory = game.shared(director.sequences.state).memory
  setQuality(memory, 'danger', 4)
  playSound(game, 'pair', { loop: true })
  flush()
  const paused = context.suspend(60)
  const rendered = context.startRendering()
  await paused
  setQuality(memory, 'danger', 6)
  flush()
  setQuality(memory, 'danger', 2)
  flush()
  const split = Math.round(context.currentTime * rate)
  await context.resume()
  const samples = (await rendered).getChannelData(0)
  game.destroy()
  return {
    starts: audio.played(),
    length: samples.length,
    aligned: samples.every((sample, index) => sample === (index < split ? 0 : left[index % rate]! / 4)),
    audible: samples.some(Boolean),
  }
}

export async function render(music: boolean, at: MusicTransition['at'], fadeBeats = 0, legacy = false) {
  const rows: MusicTransition[] = [
    { id: 'fallback', from: '*', to: 'high', at: 'now', fadeBeats: 0 },
    { id: 'exact', from: 'low', to: 'high', at, fadeBeats, stinger: 'bell' },
  ]
  const { game, context, audio, base, voice, flush } = await setup(3, legacy ? undefined : rows)
  await Promise.all([voice('quiet', 0.125, 1.25), voice('loud', 0.5, 1), voice('bell', 0.25, 0.01)])
  await audio.define({
    ...base,
    id: 'score',
    source: { type: 'interactive', tempo, clips, start: 'low', transitions: rows },
  })
  function ask(clip: string) {
    if (music) playMusic(game, clip)
    else playSound(game, 'score', { clip })
    step(game, [])
    flush()
  }
  ask('low')
  const paused = context.suspend(0.16)
  const rendered = context.startRendering()
  await paused
  const request = Math.round(context.currentTime * rate)
  ask('high')
  ask('high')
  const before = audio.state().tracks.music.map((track) => track.id)
  await context.resume()
  const samples = (await rendered).getChannelData(0)
  const boundary = legacy || at === 'now' ? request : at === 'beat' ? 4000 : at === 'bar' ? 16000 : 10000
  const first = samples.findIndex((value) => value !== 0.125)
  game.destroy()
  return {
    before,
    first,
    boundary,
    starts: audio.played(),
    onset: samples[boundary],
    middle: samples[boundary + 2000],
    after: samples[boundary + 4000],
    cues: samples.filter((value) => value === 0.75).length,
    legacyMatch: samples.every((value, index) => value === (index < request ? 0.125 : 0.5)),
  }
}
