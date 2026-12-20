import { type Ask, type Listener3D, placeSound3D, secondsFromTicks } from '@automataframework/core'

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
}

/**
 * Where each sound of the round goes in its video, from what each tick asked for (`asks`, one list a tick). Effects
 * play at their tick; a looping one once. Music and background sound play as the game's mixer plays them: asking for
 * the track that plays does nothing, a new one fades in as the old fades out, and no name fades it out. A track asked
 * for on the first tick was already playing, so it is at full from the start.
 */
export function soundPlan(asks: Ask[][], levels: Levels, listeners?: (Listener3D | undefined)[]): Played[] {
  const plan: Played[] = []
  const tracks: Partial<Record<'music' | 'background', Played>> = {}
  const looping = new Set<string>()
  asks.forEach((asked, tick) => {
    const at = secondsFromTicks(tick)
    for (const ask of asked) {
      if ('track' in ask) {
        const playing = tracks[ask.track]
        if (playing?.id === ask.id) continue
        if (playing) playing.stop = at
        delete tracks[ask.track]
        if (ask.id === undefined) continue
        const track: Played = {
          id: ask.id,
          at,
          volume: levels[ask.track] * levels.master,
          loop: true,
          fadeIn: tick > 0,
        }
        tracks[ask.track] = track
        plan.push(track)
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
    const gain = new GainNode(audio, { gain: played.fadeIn ? 0 : played.volume })
    if (played.fadeIn) gain.gain.linearRampToValueAtTime(played.volume, played.at + 1.5)
    if (played.stop !== undefined) {
      gain.gain.setValueAtTime(played.volume, played.stop)
      gain.gain.linearRampToValueAtTime(0, played.stop + 1.5)
      source.stop(played.stop + 1.5)
    }
    source.connect(gain)
    if (played.pan) gain.connect(new StereoPannerNode(audio, { pan: played.pan })).connect(audio.destination)
    else gain.connect(audio.destination)
    source.start(played.at)
  }
  return audio.startRendering()
}
