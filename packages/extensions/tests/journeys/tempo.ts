import { testRenderer } from '../../../../tests/lib/renderer.ts'
import {
  createEngine,
  createSimulation,
  hashState,
  hostOf,
  listenFrom2D,
  stopMusic,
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
async function setup(seconds: number, transitions?: MusicTransition[], channels = 1) {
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
  const context = new OfflineAudioContext(channels, seconds * rate, rate)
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

export async function reverseFade(stop: boolean) {
  const { game, context, voice, flush } = await setup(3)
  await Promise.all([voice('quiet', 0.125, 1), voice('loud', 0.5, 1), voice('end', 1, 1)])
  function ask(sound: string, fadeSeconds = 0, transitions: MusicTransition[] = []) {
    playMusic(game, sound, { layers: [{ sound, gain: 1 }], fadeSeconds, tempo, transitions })
    flush()
  }
  ask('quiet')
  const leave = context.suspend(0.16)
  const back = context.suspend(0.32)
  const rendered = context.startRendering()
  await leave
  if (stop) {
    stopMusic(game)
    flush()
  } else ask('loud', 1)
  await context.resume()
  await back
  ask('quiet')
  ask('end', 0, [{ id: 'next', from: 'quiet', to: 'end', at: 'bar' }])
  await context.resume()
  const samples = (await rendered).getChannelData(0)
  game.destroy()
  return samples.findIndex((value) => value === 1)
}

export async function spatialCue() {
  const { game, context, audio, base, voice, flush } = await setup(1, undefined, 2)
  await Promise.all([voice('quiet', 0, 1), voice('loud', 0, 1), voice('bell', 1, 0.01)])
  const transitions = [{ id: 'cue', from: 'low', to: 'high', at: 'now', fadeBeats: 0, stinger: 'bell' }] as const
  await audio.define({ ...base, id: 'score', source: { type: 'interactive', tempo, clips, start: 'low', transitions } })
  playSound(game, 'score')
  flush()
  listenFrom2D(await testRenderer(hostOf(game.state)), { x: 0, y: 0 }, 200)
  playSound(game, 'score', { clip: 'high', volume: 0.5, position2D: { x: 50, y: 0 }, reach: { near: 0, far: 100 } })
  flush()
  const rendered = await context.startRendering()
  game.destroy()
  return [rendered.getChannelData(0)[0], rendered.getChannelData(1)[0]]
}

export async function loopedStems() {
  const { game, context, audio, base, voice, flush } = await setup(2)
  await Promise.all([voice('quiet', 0.125, 0.5), voice('loud', 0.25, 0.5), voice('end', 1, 1)])
  await audio.define({ ...base, id: 'pair', source: { type: 'synchronized', stems: clips } })
  await audio.define({
    ...base,
    id: 'list',
    source: {
      type: 'playlist',
      order: 'sequence',
      loop: true,
      fadeSeconds: 0.125,
      sounds: [{ id: 'both', sound: 'pair' }],
    },
  })
  playMusic(game, 'list', { layers: [{ sound: 'list', gain: 1 }], fadeSeconds: 0 })
  flush()
  const paused = context.suspend(0.832)
  const rendered = context.startRendering()
  await paused
  playMusic(game, 'end', {
    layers: [{ sound: 'end', gain: 1 }],
    fadeSeconds: 0,
    transitions: [{ id: 'next', from: 'list', to: 'end', at: 'end' }],
  })
  flush()
  await context.resume()
  const samples = (await rendered).getChannelData(0)
  game.destroy()
  return {
    seam: [3000, 3500, 3999, 6000, 6500, 6999].map((index) => samples[index]),
    cut: samples.findIndex((value) => value === 1),
  }
}
