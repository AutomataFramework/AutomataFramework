import type { SoundFile } from './sound.ts'
import { renderVoice } from './play-voice.ts'
import type { Simulation } from '../engine/types.ts'
import { type SoundOptions, type Heard, type Listener2D, takeListener2D, placeSound2D } from '../requests/position.ts'
import { type Listener3D, takeListener3D, placeSound3D } from '../requests/sound-position-3d.ts'
import { clamp } from '../numbers/numbers.ts'
import { hostOf, type SimulationHost as GameContext } from '../world/host.ts'
import { type Order, createDirector, fadeLevel } from './director.ts'
import { type QueuedTrack, takeSounds } from '../requests/queue.ts'
import { seededRandom } from '../numbers/random.ts'
import { createVoices, pitchSpread } from './voices.ts'

type Bus = 'master' | 'music' | 'effects' | 'background'
type TrackBus = 'music' | 'background'
/** How many straight steps a fade's curve is drawn in on a gain node. */
const fadeSteps = 24
type TrackLevel = { id: string; level: number }
/** What plays now: the time on the audio clock, each bus's tracks with their own level, and the effects playing. */
export type AudioState = { time: number; tracks: Record<TrackBus, TrackLevel[]>; effects: number }

/**
 * Sound through the Web Audio API (Facade, and the adapter the director and the voices are carried out by): a master
 * volume with a music, an effects and a background bus under it. Browsers keep sound off until the person first touches
 * or presses something, so it wakes on the first one; music and background sound asked for before then start at it,
 * and effects asked for before then are dropped.
 */
export function createAudio() {
  const context = new AudioContext()
  const master = context.createGain()
  master.connect(context.destination)
  const buses: Record<Bus, GainNode> = {
    master,
    music: context.createGain(),
    effects: context.createGain(),
    background: context.createGain(),
  }
  for (const bus of [buses.music, buses.effects, buses.background]) bus.connect(master)
  const sounds = new Map<string, AudioBuffer>()
  // The volumes as they were last set. `gain` answers from these, not from the nodes: while sound is running, reading a
  // node's `gain.value` straight after setting it can give the value from before, because the audio thread writes it too.
  const levels: Record<Bus, number> = { master: 1, music: 1, effects: 1, background: 1 }
  let muted = false
  let started = 0
  const level = (bus: Bus): number => (bus === 'master' && muted ? 0 : levels[bus])
  const apply = (bus: Bus): void => {
    buses[bus].gain.value = level(bus)
  }

  // Every press, not only the first: a device can hold sound again later (a call, Safari's own pause). A finger's tap
  // is let through on its way up too, where Safari on a phone or an iPad lets sound start.
  const wake = (): void => {
    if (context.state !== 'running') void context.resume().catch(() => {})
  }
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const) {
    globalThis.addEventListener?.(type, wake)
  }

  const definitions = new Map<string, SoundFile>()
  const rendered = new Map<string, AudioBuffer>()
  const bufferOf = (id: string) => rendered.get(id) ?? sounds.get(definitions.get(id)?.file ?? id)
  const warned = new Set<string>()
  /** A sound that is not loaded plays nothing, and says so once. */
  const ready = (id: string): AudioBuffer | undefined => {
    const buffer = bufferOf(id)
    if (!buffer && !warned.has(id)) {
      warned.add(id)
      console.warn(`The sound "${id}" is not loaded, so it plays nothing.`)
    }
    return buffer
  }
  const source = (buffer: AudioBuffer, volume: number, bus: Bus, pan?: number, output = buses[bus]) => {
    const node = context.createBufferSource()
    node.buffer = buffer
    const gain = context.createGain()
    gain.gain.value = volume
    const panner = pan === undefined ? undefined : context.createStereoPanner?.()
    node.connect(gain)
    if (panner) {
      panner.pan.value = pan ?? 0
      gain.connect(panner).connect(buses[bus])
    } else gain.connect(output)
    started += 1
    return { node, gain, panner }
  }

  const playing = new Map<string, Set<AudioBufferSourceNode>>()
  /** The sounds looping now, by id: one copy each, so music asked for at the start of every game never stacks. */
  const looping = new Map<string, ReturnType<typeof source>>()
  const voices = createVoices({ random: seededRandom(0x50f7) })
  const sources = new Map<number, AudioBufferSourceNode>()

  function play(
    id: string,
    options: SoundOptions = {},
    listener2D?: Listener2D,
    listener3D?: Listener3D,
  ): Heard | undefined {
    const buffer = ready(id)
    if (!buffer) return
    const definition = definitions.get(id)
    const bus = definition?.bus
    const defaultBus = bus === 'music' || bus === 'background' ? bus : 'effects'
    const loop = options.loop === true
    const { position2D, position3D, mark } = options
    const spatial = position3D && listener3D && placeSound3D(position3D, listener3D, options.reach)
    const { pan, gain } =
      spatial ?? (position2D && listener2D ? placeSound2D(position2D, listener2D, options.reach) : { pan: 0, gain: 1 })
    const volume = (options.volume ?? 1) * (definition?.gain ?? 1) * gain
    const position = position3D ? { position3D } : position2D && { position2D }
    const heard =
      position && mark && volume > 0
        ? {
            id,
            mark,
            ...position,
            pan,
            gain: volume,
            near: (!!spatial || (!!position2D && !!listener2D)) && gain === 1,
            ...(spatial && { bearing: spatial.bearing, facing: 0 }),
            ...(spatial?.lift && { lift: spatial.lift }),
            ...(options.markKind && { markKind: options.markKind }),
            ...(options.danger !== undefined && { danger: options.danger }),
            ...(options.lift && { lift: options.lift }),
            ...(position2D && listener2D?.facing !== undefined && { facing: listener2D.facing }),
            seconds: clamp(buffer.duration, 0.4, 3),
          }
        : undefined
    const existing = loop && looping.get(id)
    if (existing) {
      existing.gain.gain.setTargetAtTime(volume, context.currentTime, 0.05)
      existing.panner?.pan.setTargetAtTime(pan, context.currentTime, 0.05)
      return heard
    }
    // Before the first press an effect would only wait and then play late, in a burst with the rest.
    if (!loop && context.state !== 'running') return
    const voice = loop
      ? undefined
      : voices.start(id, context.currentTime, options.pitch ?? definition?.pitchSpread ?? pitchSpread)
    if (!loop && !voice) return
    const stereo = position2D || spatial || loop
    const startedSound = source(buffer, volume, options.bus ?? defaultBus, stereo ? pan : undefined)
    const { node } = startedSound
    node.loop = loop
    const copies = playing.get(id) ?? new Set<AudioBufferSourceNode>()
    playing.set(id, copies)
    copies.add(node)
    if (loop) looping.set(id, startedSound)
    if (voice) {
      node.playbackRate.value = options.playbackRate ?? voice.rate
      sources.set(voice.voice, node)
      for (const old of voice.evict) sources.get(old)?.stop()
    }
    node.addEventListener('ended', () => {
      copies.delete(node)
      if (looping.get(id) === startedSound) looping.delete(id)
      if (voice) {
        voices.end(voice.voice)
        sources.delete(voice.voice)
      }
    })
    node.start()
    return heard
  }

  const lengthOf = (id: string): number => bufferOf(id)?.duration ?? 0
  const directors = { music: createDirector(lengthOf), background: createDirector(lengthOf) }
  type ActiveTrack = { voices: ReturnType<typeof source>[]; levels: number[]; gain: GainNode }
  const tracks: Record<TrackBus, Map<string, ActiveTrack>> = {
    music: new Map(),
    background: new Map(),
  }
  /** Carries out what a bus's director decided: gain ramps, start places and stops. */
  function carry(bus: TrackBus, orders: Order[], layers?: QueuedTrack['options']['layers']): void {
    for (const order of orders) {
      if ('start' in order) {
        const envelope = layers && context.createGain()
        envelope?.connect(buses[bus])
        const parts = layers ?? [{ sound: order.start, gain: 0 }]
        const sourcesForTrack = parts.map(({ sound, gain }) => {
          const buffer = bufferOf(sound)!
          const voice = source(buffer, gain, bus, undefined, envelope)
          voice.node.loop = true
          voice.node.start(order.at, order.offset % buffer.duration)
          return voice
        })
        tracks[bus].set(order.start, {
          voices: sourcesForTrack,
          levels: parts.map(({ gain }) => gain),
          gain: envelope ?? sourcesForTrack[0]!.gain,
        })
      } else if ('fade' in order) {
        const gain = tracks[bus].get(order.fade)?.gain.gain
        gain?.cancelScheduledValues(order.at)
        if (order.until === order.at) {
          gain?.setValueAtTime(order.to, order.at)
          continue
        }
        gain?.setValueAtTime(order.from, order.at)
        // The equal-power curve in short straight steps, which every browser ramps the same way.
        for (let step = 1; step <= fadeSteps; step += 1) {
          const progress = step / fadeSteps
          const when = order.at + (order.until - order.at) * progress
          gain?.linearRampToValueAtTime(fadeLevel(order.from, order.to, progress), when)
        }
      } else {
        for (const { node } of tracks[bus].get(order.stop)?.voices ?? []) node.stop()
        tracks[bus].delete(order.stop)
      }
    }
  }
  function ask(track: QueuedTrack): void {
    const director = directors[track.track]
    const now = context.currentTime
    if (track.id === undefined) carry(track.track, director.stop(now))
    // A track that is not loaded keeps what plays.
    else {
      const { layers } = track.options
      if (layers ? !layers.length || !layers.every((layer) => ready(layer.sound)) : !ready(track.id)) return
      carry(track.track, director.play(track.id, track.options, now), layers)
      const active = tracks[track.track].get(track.id)
      if (!active) return
      layers?.forEach(({ gain }, index) => {
        const volume = active.voices[index]?.gain.gain
        if (!volume || active.levels[index] === gain) return
        volume.setValueAtTime(gain, now)
        active.levels[index] = gain
      })
    }
  }
  const settle = (): void => {
    for (const bus of ['music', 'background'] as const) carry(bus, directors[bus].settle(context.currentTime))
  }

  return {
    play,
    /** Render each voice once so effects, loops and replay capture share the same samples. */
    async define(sound: SoundFile): Promise<void> {
      if (sound.voice) rendered.set(sound.id, await renderVoice(sound.voice, context.sampleRate))
      else rendered.delete(sound.id)
      definitions.set(sound.id, sound)
    },
    /** Makes a sound ready to play by its id, from the bytes of a sound file. */
    async load(id: string, bytes: ArrayBuffer): Promise<void> {
      sounds.set(id, await context.decodeAudioData(bytes))
    },
    /** Plays what the game whose context is `own` asked for since the last call: sounds, music, background. Once a frame. */
    playQueued(simulation: Simulation | undefined, own?: GameContext): Heard[] {
      const host = own ?? (simulation && hostOf(simulation.state))
      const listener2D = host && takeListener2D(host)
      const listener3D = host && takeListener3D(host)
      const heard: Heard[] = []
      settle()
      for (const asked of takeSounds(simulation)) {
        if ('track' in asked) ask(asked)
        else {
          const item = play(asked.id, asked.options, listener2D, listener3D)
          if (item) heard.push(item)
        }
      }
      return heard
    },
    /** A loaded sound's own samples, by its id: what a saved video of a replay mixes its sound from. */
    buffer: (id: string): AudioBuffer | undefined => bufferOf(id),
    /** Stops every copy of a sound, a looping one too; asked for again, it starts afresh. */
    stop(id: string): void {
      for (const node of playing.get(id) ?? []) node.stop()
      playing.get(id)?.clear()
      looping.delete(id)
    },
    setGain(bus: Bus, value: number): void {
      levels[bus] = clamp(value)
      apply(bus)
    },
    mute(on: boolean): void {
      muted = on
      apply('master')
    },
    /** How many sounds have started since this was made: what the tests and `?debug` read. */
    played: (): number => started,
    /** The volume a bus is set to, between 0 and 1: what its gain node is given. The master reads 0 while muted. */
    gain: (bus: string): number => (Object.hasOwn(levels, bus) ? level(bus as Bus) : 0),
    /** What plays now, for the tests: each track's own level (before its bus), and how many effects play. */
    state(): AudioState {
      settle()
      const time = context.currentTime
      return {
        time,
        tracks: { music: directors.music.levels(time), background: directors.background.levels(time) },
        effects: voices.count(),
      }
    },
  }
}
