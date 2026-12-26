import { type Ask, clamp, type Listener3D, placeSound3D, secondsFromTicks } from '@automataframework/core'

// A round's sounds mixed down into one, for its video: what the game's mixer would have played, tick by tick.

/** The sample rate of the mix. */
export const sampleRate = 48_000

/** How loud each bus plays, from the player's sliders (`mix`), with the master. */
export type Levels = { master: number; music: number; effects: number; background: number }
/** One sound in the video: from `at` seconds, looping or not, fading in, and fading out from `stop` if it stops. */
export type Played = {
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

/**
 * Where each sound of the round goes in its video, from what each tick asked for (`asks`, one list a tick). Effects
 * play at their tick; a looping one once. Music and background sound play as the game's mixer plays them: asking for
 * the track that plays does nothing, a new one fades in as the old fades out, and no name fades it out. A track asked
 * for on the first tick was already playing, so it is at full from the start.
 */
export function soundPlan(asks: Ask[][], levels: Levels, listeners?: (Listener3D | undefined)[]): Played[] {
  const plan: Played[] = []
  type Playing = { id: string; layers: Played[] }
  const tracks: Partial<Record<'music' | 'background', Playing>> = {}
  const places = { music: new Map<string, number>(), background: new Map<string, number>() }
  const looping = new Set<string>()
  asks.forEach((asked, tick) => {
    const at = secondsFromTicks(tick)
    for (const ask of asked) {
      if ('track' in ask) {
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
        const volume = levels[ask.track] * levels.master
        const group = (layers ?? [{ sound: ask.id, gain: 1 }]).map(({ sound, gain }) => {
          const layer: Played = { id: sound, at, volume, loop: true, fadeIn: tick > 0 && fadeSeconds !== 0 }
          if (fadeSeconds !== undefined) layer.fadeInSeconds = fadeSeconds
          if (offset) layer.offset = offset
          if (layers) layer.gains = [{ at, gain }]
          return layer
        })
        tracks[ask.track] = { id: ask.id, layers: group }
        plan.push(...group)
      } else {
        const loop = ask.options.loop === true
        if (loop && looping.has(ask.id)) continue
        if (loop) looping.add(ask.id)
        const volume = (ask.options.volume ?? 1) * levels[ask.options.bus ?? 'effects'] * levels.master
        const listener = listeners?.[tick]
        const { position3D, reach } = ask.options
        const placed = position3D && listener && placeSound3D(position3D, listener, reach)
        plan.push({
          id: ask.id,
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
) {
  const audio = new OfflineAudioContext(2, Math.max(1, Math.ceil(secondsFromTicks(ticks) * sampleRate)), sampleRate)
  for (const played of plan) {
    const samples = buffer(played.id)
    if (!samples) continue
    const source = new AudioBufferSourceNode(audio, { buffer: samples, loop: played.loop })
    source.start(played.at, (played.offset ?? 0) % samples.duration)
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
      source.stop(end)
    }
    if (played.gains) {
      const layer = new GainNode(audio)
      for (const change of played.gains) layer.gain.setValueAtTime(change.gain, change.at)
      source.connect(layer).connect(gain)
    } else source.connect(gain)
    if (played.pan) gain.connect(new StereoPannerNode(audio, { pan: played.pan })).connect(audio.destination)
    else gain.connect(audio.destination)
  }
  return audio.startRendering()
}
