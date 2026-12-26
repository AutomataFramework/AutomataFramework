import { createSoundMixer, createTrackPlayer } from '@automataframework/core/browser'
import {
  clamp,
  type SoundFile,
  type AudioBusLayout,
  type Ask,
  type Listener3D,
  placeSound3D,
  secondsFromTicks,
} from '@automataframework/core'

// A round's sounds mixed down into one, for its video: what the game's mixer would have played, tick by tick.

/** The sample rate of the mix. */
export const sampleRate = 48_000

/** How loud each bus plays, from the player's sliders (`mix`), with the master. */
export type Levels = { master: number; music: number; effects: number; background: number }
export type AudioFiles = { definitions?: SoundFile[] | undefined; layout?: AudioBusLayout | undefined }
/** One sound in the video, with its start, fades and optional stop. */
export type Played = {
  request?: Ask
  route?: { bus: string | undefined; tick: number; speed?: number | undefined; track?: boolean }
  id: string
  at: number
  volume: number
  pan?: number
  loop: boolean
  fadeIn: boolean
  stop?: number
  fadeInSeconds?: number
  fadeOutSeconds?: number
  offset?: number
  gains?: { at: number; gain: number }[]
}

function loops(id: string, definitions: ReadonlyMap<string, SoundFile>, seen = new Set<string>()): boolean {
  const source = definitions.get(id)?.source
  if (!source || source.type === 'interactive' || seen.has(id)) return false
  if (source.type === 'playlist' && source.loop) return true
  seen.add(id)
  const repeats = ({ sound }: { sound: string }) => loops(sound, definitions, seen)
  const result =
    source.type === 'randomizer'
      ? source.pool.every(repeats)
      : (source.type === 'playlist' ? source.sounds : source.stems).some(repeats)
  seen.delete(id)
  return result
}

/**
 * Where each sound of the round goes in its video, from what each tick asked for (`asks`, one list a tick). Effects
 * play at their tick; a looping one once. Music and background sound play as the game's mixer plays them: asking for
 * the track that plays does nothing, a new one fades in as the old fades out, and no name fades it out. A track asked
 * for on the first tick was already playing, so it is at full from the start.
 */
export function soundPlan(
  asks: Ask[][],
  levels: Levels,
  listeners?: (Listener3D | undefined)[],
  files?: AudioFiles,
): Played[] {
  const plan: Played[] = []
  const definitions = new Map(files?.definitions?.map((sound) => [sound.id, sound]))
  const timed = asks.some((batch) =>
    batch.some((ask) => 'track' in ask && ask.track === 'music' && (ask.options.tempo || ask.options.transitions)),
  )
  const routed = files?.layout || definitions.size || timed
  type Playing = { id: string; layers: Played[] }
  const tracks: Partial<Record<'music' | 'background', Playing>> = {}
  const places = { music: new Map<string, number>(), background: new Map<string, number>() }
  const looping = new Set<string>()
  asks.forEach((asked, tick) => {
    const at = secondsFromTicks(tick)
    for (const ask of asked) {
      if ('track' in ask) {
        if (timed && ask.track === 'music') {
          plan.push({
            id: ask.id ?? '',
            request: ask,
            at,
            volume: 1,
            loop: true,
            fadeIn: false,
            route: { bus: ask.track, tick: ask.tick ?? tick },
          })
          continue
        }
        const playing = tracks[ask.track]
        const { fadeSeconds, layers, resume } = ask.options
        if (playing && playing.id === ask.id) {
          layers?.forEach(({ gain }, index) => {
            const gains = playing.layers[index]?.gains
            if (gains && gains.at(-1)?.gain !== gain) gains.push({ at, gain })
          })
          continue
        }
        const saved = places[ask.track]
        if (playing) {
          const first = playing.layers[0]!
          saved.set(playing.id, (first.offset ?? 0) + at - first.at)
          for (const layer of playing.layers) {
            layer.stop = at
            if (fadeSeconds !== undefined) layer.fadeOutSeconds = fadeSeconds
          }
        }
        delete tracks[ask.track]
        if (ask.id === undefined) continue
        const offset = resume && saved.get(ask.id)
        const volume = routed ? 1 : levels[ask.track] * levels.master
        const group = (layers ?? [{ sound: ask.id, gain: 1 }]).map(({ sound, gain }) => {
          const layer: Played = { id: sound, at, volume, loop: true, fadeIn: tick > 0 && fadeSeconds !== 0 }
          if (routed)
            layer.route = { bus: definitions.get(sound)?.bus ?? ask.track, tick: ask.tick ?? tick, track: true }
          if (fadeSeconds !== undefined) layer.fadeInSeconds = fadeSeconds
          if (offset) layer.offset = offset
          if (layers) layer.gains = [{ at, gain }]
          return layer
        })
        tracks[ask.track] = { id: ask.id, layers: group }
        plan.push(...group)
      } else {
        const source = definitions.get(ask.id)?.source
        const loop = source?.type !== 'interactive' && (ask.options.loop === true || loops(ask.id, definitions))
        if (loop && looping.has(ask.id)) continue
        if (loop) looping.add(ask.id)
        const { bus, playbackRate } = ask.options
        const volume =
          (ask.options.volume ?? 1) *
          (routed ? 1 : (bus === 'master' ? 1 : (levels[bus as keyof Levels] ?? levels.effects)) * levels.master)
        const listener = listeners?.[tick]
        const { position3D, reach } = ask.options
        const placed = position3D && listener && placeSound3D(position3D, listener, reach)
        plan.push({
          id: ask.id,
          ...(source?.type === 'interactive' && { request: ask }),
          ...(routed && { route: { bus, tick: ask.tick ?? tick, speed: playbackRate } }),
          at,
          volume: volume * (placed?.gain ?? 1),
          ...(placed && { pan: placed.pan }),
          loop,
          fadeIn: false,
        })
      }
    }
  })
  return plan
}

/** A round's sounds, each at its tick, mixed down into one stereo buffer (`soundPlan` says where each goes). */
export async function mixDown(
  plan: ReturnType<typeof soundPlan>,
  buffer: (id: string) => AudioBuffer | undefined,
  ticks: number,
  files?: AudioFiles,
  levels?: Levels,
) {
  const audio = new OfflineAudioContext(2, Math.max(1, Math.ceil(secondsFromTicks(ticks) * sampleRate)), sampleRate)
  const definitions = new Map(files?.definitions?.map((sound) => [sound.id, sound]))
  const mixer =
    files?.layout || definitions.size || plan.some((row) => row.request)
      ? createSoundMixer(audio, definitions, buffer, files?.layout)
      : undefined
  if (levels) mixer?.settings(levels)
  const players = new Map<string, ReturnType<typeof createTrackPlayer>>()
  const repeating = new Set<string>()
  for (const played of plan) {
    const { route, request, at } = played
    if (mixer && route && request) {
      const key = 'track' in request ? 'music' : 'sound/' + request.id
      const player = players.get(key) ?? createTrackPlayer(audio, mixer)
      players.set(key, player)
      if ('track' in request) {
        if (request.id === undefined) player.stop(at)
        else
          player.play(request.id, at ? request.options : { ...request.options, fadeSeconds: 0 }, route.tick, at, {
            bus: request.track,
            track: true,
          })
      } else {
        const definition = definitions.get(request.id)
        if (definition?.source?.type === 'interactive')
          player.interactive(definition.source, request.options.clip, route.tick, at, {
            volume: played.volume * (definition.gain ?? 1),
            bus: route.bus ?? definition.bus,
            pan: played.pan,
            speed: route.speed,
          })
      }
      continue
    }
    if (route && !route.track && repeating.has(played.id)) continue
    const selection = route && mixer?.plan(played.id, route.tick, route.speed)
    if (selection && mixer && route && !route.track) {
      if (played.loop || selection.loopAt !== undefined) repeating.add(played.id)
      mixer.schedule(selection, { ...played, output: (bus) => mixer.output(route.bus ?? bus ?? 'effects') })
      continue
    }
    const samples = buffer(played.id)
    if (!samples && !selection) continue
    const fadeIn = played.fadeIn ? (played.fadeInSeconds ?? 1.5) : 0
    const gain = new GainNode(audio, { gain: fadeIn > 0 ? 0 : played.volume })
    if (fadeIn > 0) {
      gain.gain.setValueAtTime(0, played.at)
      gain.gain.linearRampToValueAtTime(played.volume, played.at + fadeIn)
    }
    if (played.stop !== undefined) {
      const end = played.stop + (played.fadeOutSeconds ?? 1.5)
      const elapsed = played.stop - played.at
      const atStop = fadeIn > 0 ? played.volume * clamp(elapsed / fadeIn) : played.volume
      gain.gain.cancelScheduledValues(played.stop)
      if (elapsed > 0 && elapsed <= fadeIn) gain.gain.linearRampToValueAtTime(atStop, played.stop)
      gain.gain.setValueAtTime(atStop, played.stop)
      if (end > played.stop) gain.gain.linearRampToValueAtTime(0, end)
    }
    let input = gain
    if (played.gains) {
      const layer = new GainNode(audio)
      for (const change of played.gains) layer.gain.setValueAtTime(change.gain, change.at)
      layer.connect(gain)
      input = layer
    }
    if (selection && mixer && definitions.get(played.id)?.source) {
      const copy = mixer.schedule(selection, {
        at: played.at,
        volume: 1,
        loop: true,
        offset: played.offset ?? 0,
        output: () => input,
      })
      if (played.stop !== undefined) copy.stop(played.stop + (played.fadeOutSeconds ?? 1.5))
    } else if (samples) {
      const source = new AudioBufferSourceNode(audio, { buffer: samples, loop: played.loop })
      source.connect(input)
      source.start(played.at, (played.offset ?? 0) % samples.duration)
      if (played.stop !== undefined) source.stop(played.stop + (played.fadeOutSeconds ?? 1.5))
    }
    const output = route && mixer ? mixer.output(route.bus ?? 'effects') : audio.destination
    if (played.pan) gain.connect(new StereoPannerNode(audio, { pan: played.pan })).connect(output)
    else gain.connect(output)
  }
  return audio.startRendering()
}
