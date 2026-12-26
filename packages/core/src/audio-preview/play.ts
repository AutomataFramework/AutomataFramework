import type { Simulation } from '../engine/types.ts'
import type { SoundFile } from '../audio-content/sound.ts'
import type { TrackOptions } from '../requests/queue.ts'
import type { SoundPreviewRequest, SoundPreviewResult } from '../preview-ports/types.ts'
import { createTrackPlayer } from '../audio-tracks/player.ts'
import { fadeSeconds } from '../audio-tracks/director.ts'
import { createPlayback, type createSoundMixer } from '../audio-sources/mixer.ts'
import { playlistOrder } from '../audio-sources/plan.ts'
import { change } from '../audio-sources/timing.ts'

type Mixer = ReturnType<typeof createSoundMixer>
type Score = TrackOptions & { states: { id: string; fadeSeconds?: number; layers: { sound: string }[] }[] }
type Transition = Extract<SoundPreviewRequest, { kind: 'transition' }>

function transition(simulation: Simulation, request: Transition, file?: SoundFile) {
  const { id, from, to, music } = request
  const score = music
    ? simulation.content<Score>('music', id)
    : file?.source?.type === 'interactive'
      ? file.source
      : undefined
  if (!score) throw Error('Choose music or an interactive sound.')
  const options = (name: string): TrackOptions => {
    const state = 'states' in score ? score.states.find((row) => row.id === name) : undefined
    const clip = 'clips' in score ? score.clips.find((row) => row.id === name) : undefined
    const layers = state?.layers ?? (clip && [{ sound: clip.sound }])
    if (!layers) throw Error('Unknown transition state "' + name + '".')
    return {
      ...(score.tempo && { tempo: score.tempo }),
      ...(score.transitions && { transitions: score.transitions }),
      fadeSeconds: name === from ? 0 : (state?.fadeSeconds ?? fadeSeconds),
      layers: layers.map(({ sound }) => ({ sound, gain: 1 })),
    }
  }
  if (from === to || !score.transitions?.some((row) => row.to === to && (row.from === from || row.from === '*')))
    throw Error('Choose a transition in the score.')
  return { first: options(from), second: options(to) }
}

export function audition(
  context: BaseAudioContext,
  definitions: ReadonlyMap<string, SoundFile>,
  buffer: (id: string) => AudioBuffer | undefined,
  live: Mixer,
  simulation: Simulation,
  started: () => void,
) {
  const local = createPlayback(context, definitions, buffer)
  const copies = new Set<{ stop(at?: number): void }>()
  const mixer: Mixer = {
    ...live,
    ...local,
    schedule(selection, playback) {
      const copy = local.schedule(selection, playback)
      copies.add(copy)
      return copy
    },
  }
  let queue: { id: string; ids: string[]; index: number } | undefined
  function stop() {
    for (const copy of copies) copy.stop()
    copies.clear()
    mixer.resetPools()
  }
  function plan(id: string, seed: number, speed = 1) {
    const result = mixer.plan(id, seed, speed)
    if (!result) throw Error('Load the sound "' + id + '" first.')
    return result
  }
  function switchPart(request: Transition, file?: SoundFile) {
    const { first, second } = transition(simulation, request, file)
    const player = createTrackPlayer(context, mixer, started)
    const output = {
      bus: request.music ? 'music' : file?.bus,
      volume: request.music ? 1 : (file?.gain ?? 1),
      track: !!request.music,
    }
    const now = context.currentTime
    const duration = Math.max(
      ...first.layers!.map((layer) => {
        const selection = plan(layer.sound, 0)
        return selection.duration - (selection.overlap ?? 0)
      }),
    )
    for (const layer of second.layers!) plan(layer.sound, 0)
    const { at, options, stinger } = change({ id: request.from, origin: now, duration }, request.to, second, now)
    if (stinger) plan(stinger, 0)
    mixer.resetPools()
    player.play(request.from, first, 0, now, output)
    const outgoing = [...copies]
    player.play(request.to, second, 0, now, output)
    for (const copy of outgoing) copy.stop(at + (options.fadeSeconds ?? 0))
  }
  function play(request: SoundPreviewRequest | null, volume = 1, speed = 1): SoundPreviewResult {
    const picked: string[] = []
    stop()
    if (!request) {
      queue = undefined
      return { picked }
    }
    const file = definitions.get(request.id)
    const source = file?.source
    if (request.kind === 'transition') {
      queue = undefined
      mixer.updateQualities(undefined)
      switchPart(request, file)
      return { picked }
    }
    const { id, quality, count = 1, seed = 0, next } = request
    if (!Number.isSafeInteger(count) || count < 1 || count > 256) throw Error('Choose from 1 to 256 sounds.')
    if (next && source?.type !== 'playlist') throw Error('Choose a playlist for next.')
    mixer.updateQualities((name) => (typeof quality === 'number' ? quality : quality?.[name]))
    let sound = id
    if (source?.type === 'playlist') {
      if (!next || queue?.id !== id) queue = { id, ids: playlistOrder(source, id, seed), index: 0 }
      else queue.index = (queue.index + 1) % queue.ids.length
      sound = queue.ids[queue.index]!
      volume *= file?.gain ?? 1
    } else queue = undefined
    const plans = Array.from({ length: count }, (_, index) => plan(sound, seed + index, speed))
    let at = context.currentTime
    for (const selection of plans) {
      if (source?.type === 'randomizer' || request.count !== undefined) picked.push(selection.clips[0]!.id)
      mixer.schedule(selection, {
        at,
        volume,
        loop: source?.type === 'interactive',
        output: (bus) => live.output(file?.bus ?? bus ?? 'effects'),
        started,
      })
      at += selection.duration
    }
    return { picked }
  }
  return { play, stop }
}
