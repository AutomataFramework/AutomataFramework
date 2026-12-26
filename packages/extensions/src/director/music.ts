import {
  action,
  clamp,
  inverseLerp,
  playMusic,
  qualityOf,
  sharedCache,
  stopMusic,
  type RuleMemory,
  type Simulation,
} from '@automataframework/core'
import { musicParams, musicSchema, type MusicFile } from '../director-content/music.ts'

export type MusicState = { requestedMusic?: { state: string; resume?: boolean }; music?: string }

export function musicPlan(files: readonly MusicFile[], read: (simulation: Simulation) => MusicState) {
  const scores = new Map<string, MusicFile>()
  const states = new Map<string, ReturnType<typeof musicSchema.parse>['states'][number] & { fadeSeconds: number }>()
  for (const file of files) {
    const score = musicSchema.parse(file)
    for (const state of score.states) {
      if (states.has(state.id)) throw Error('Duplicate music state "' + state.id + '".')
      scores.set(state.id, score)
      states.set(state.id, { ...state, fadeSeconds: state.fadeSeconds ?? score.fadeSeconds })
    }
  }
  const fade = sharedCache('musicFade', { create: (): { seconds?: number } => ({}) })
  type Options = { fadeSeconds?: number | undefined; resume?: boolean | undefined }
  function request(simulation: Simulation, state: string, options: Options) {
    if (!states.has(state)) throw Error('Unknown music state "' + state + '".')
    read(simulation).requestedMusic = { state, ...(options.resume && { resume: true }) }
    const override = simulation.shared(fade)
    if (options.fadeSeconds === undefined) delete override.seconds
    else override.seconds = options.fadeSeconds
  }
  function ask(simulation: Simulation, params: { state: string } & Options) {
    request(simulation, params.state, params)
  }
  const change = action({
    name: 'music',
    label: 'Play music',
    params: musicParams,
    run(simulation, params) {
      ask(simulation, params)
      return 'done'
    },
    finish: ask,
  })
  function update(simulation: Simulation, own: MusicState, memory: RuleMemory, phase?: string) {
    const requested = phase ? undefined : own.requestedMusic
    const id = phase ?? requested?.state
    if (!id) {
      if (own.music) stopMusic(simulation)
      delete own.music
      return
    }
    const state = states.get(id)
    if (!state) throw Error('Unknown music state "' + id + '".')
    own.music = id
    const cache = simulation.shared(fade)
    const override = requested ? cache.seconds : undefined
    if (requested) delete cache.seconds
    const score = scores.get(id)!
    playMusic(simulation, id, {
      ...(score.tempo && { tempo: score.tempo }),
      ...(score.transitions && { transitions: score.transitions }),
      fadeSeconds: override ?? state.fadeSeconds,
      ...(requested?.resume && { resume: true }),
      layers: state.layers.map(({ sound, quality, from = 0, to = 1 }) => {
        const value = quality && qualityOf(memory, quality)
        return { sound, gain: typeof value === 'number' ? clamp(inverseLerp(from, to, value)) : 1 }
      }),
    })
  }
  return { change, request: states.size ? request : undefined, update, fade }
}
