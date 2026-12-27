import { inspecting } from '../preview-ports/enabled.ts'
import { listening } from '../audio-preview/listen.ts'
import { stops } from '../audio-sources/observation.ts'
import type { SoundFile } from '../audio-content/sound.ts'
import { renderVoice } from './play-voice.ts'
import type { Simulation } from '../engine/types.ts'
import { type SoundOptions, type Heard, type Listener2D, takeListener2D, placeSound2D } from '../requests/position.ts'
import { type Listener3D, takeListener3D, placeSound3D } from '../requests/sound-position-3d.ts'
import { gameTick } from '../numbers/timers.ts'
import { clamp } from '../numbers/numbers.ts'
import { hostOf, type SimulationHost as GameContext } from '../world/host.ts'
import { createTrackPlayer } from '../audio-tracks/player.ts'
import { takeSounds } from '../requests/queue.ts'
import { seededRandom } from '../numbers/random.ts'
import { createVoices, pitchSpread } from './voices.ts'

import type { AudioBusLayout } from '../audio-content/layout.ts'
import { createSoundMixer } from '../audio-sources/mixer.ts'

type TrackBus = 'music' | 'background'
type TrackLevel = { id: string; level: number }
/** What plays now: the time on the audio clock, each bus's tracks with their own level, and the effects playing. */
export type AudioState = { time: number; tracks: Record<TrackBus, TrackLevel[]>; effects: number }

/**
 * The live mixer and director. A supplied offline context uses the same nodes for sample comparisons.
 * @param layout - Bus routing configuration.
 * @param context - Live or offline audio context.
 */
export function createAudio(layout?: AudioBusLayout, context: AudioContext | OfflineAudioContext = new AudioContext()) {
  const sounds = new Map<string, AudioBuffer>()
  let started = 0
  const countStart = () => {
    started += 1
  }

  // Every press, not only the first: a device can hold sound again later (a call, Safari's own pause). A finger's tap
  // is let through on its way up too, where Safari on a phone or an iPad lets sound start.
  const wake = (): void => {
    if (context.state !== 'running') void context.resume().catch(() => {})
  }
  if (!('length' in context))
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
  const buses = createSoundMixer(context, definitions, ready, layout)
  const monitor = inspecting ? listening(context, definitions, ready, buses, countStart, layout) : undefined
  const source = (buffer: AudioBuffer, volume: number, bus: string, pan?: number) => {
    const node = context.createBufferSource()
    node.buffer = buffer
    const gain = context.createGain()
    gain.gain.value = volume
    const panner = pan === undefined ? undefined : context.createStereoPanner?.()
    node.connect(gain)
    if (panner) {
      panner.pan.value = pan ?? 0
      gain.connect(panner).connect(buses.output(bus))
    } else gain.connect(buses.output(bus))
    countStart()
    return { node, gain, panner }
  }

  type Copy = { stop(): void }
  const playing = new Map<string, Set<Copy>>()
  let lastSimulation: Simulation | undefined
  let lastTick = 0
  const repeating = new Map<string, { id: string; duration: number; gain: number }>()
  /** The sounds looping now, by id: one copy each, so music asked for at the start of every game never stacks. */
  const interactive = new Map<string, ReturnType<typeof createTrackPlayer>>()
  const looping = new Map<string, ReturnType<typeof source>>()
  const voices = createVoices({ random: seededRandom(0x50f7) })
  const sources = new Map<number, AudioBufferSourceNode>()

  const play = monitor
    ? (...args: Parameters<typeof start>) => {
        monitor.locate(args[1] ?? {}, args[2], args[3])
        try {
          return start(...args)
        } finally {
          monitor.clear()
        }
      }
    : start
  function start(
    id: string,
    options: SoundOptions = {},
    listener2D?: Listener2D,
    listener3D?: Listener3D,
    tick = 0,
  ): Heard | undefined {
    const definition = definitions.get(id)
    const loop = options.loop === true || definition?.source?.type === 'interactive'
    if (!loop && context.state !== 'running' && !('length' in context)) return
    const repeat = repeating.get(id)
    const score = definition?.source?.type === 'interactive' ? definition.source : undefined
    const selection = definition?.source && !score && !repeat ? buses.plan(id, tick, options.playbackRate) : undefined
    const first = repeat ?? selection?.clips[0]
    const buffer = definition?.source ? undefined : ready(id)
    const duration = first?.duration ?? buffer?.duration
    if (duration === undefined && !score) return
    const { position2D, position3D, mark } = options
    const spatial = position3D && listener3D && placeSound3D(position3D, listener3D, options.reach)
    const { pan, gain } =
      spatial ?? (position2D && listener2D ? placeSound2D(position2D, listener2D, options.reach) : { pan: 0, gain: 1 })
    const volume = (options.volume ?? 1) * (first?.gain ?? definition?.gain ?? 1) * gain
    if (score) {
      const player = interactive.get(id) ?? createTrackPlayer(context, buses, countStart)
      player.interactive(score, options.clip, tick, context.currentTime, {
        bus: options.bus ?? definition?.bus,
        pan: position2D || spatial ? pan : undefined,
        volume,
        speed: options.playbackRate,
      })
      interactive.set(id, player)
      return
    }
    const position = position3D ? { position3D } : position2D && { position2D }
    const heard =
      position && mark && volume > 0
        ? {
            id: first?.id ?? id,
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
            seconds: clamp(duration ?? 0, 0.4, 3),
          }
        : undefined
    if (repeat) return heard
    const copies = playing.get(id) ?? new Set<Copy>()
    playing.set(id, copies)
    if (selection && first) {
      if (loop || selection.loopAt !== undefined) repeating.set(id, first)
      const copy = buses.schedule(selection, {
        at: context.currentTime,
        volume: (options.volume ?? 1) * gain,
        loop,
        pan: position2D || spatial ? pan : undefined,
        output: (bus) => buses.output(options.bus ?? bus ?? 'effects'),
        started: countStart,
        ended: () => {
          copies.delete(copy)
        },
      })
      copies.add(copy)
      return heard
    }
    if (!buffer) return
    const existing = loop && looping.get(id)
    if (existing) {
      existing.gain.gain.setTargetAtTime(volume, context.currentTime, 0.05)
      existing.panner?.pan.setTargetAtTime(pan, context.currentTime, 0.05)
      monitor?.update(existing.node, (options.volume ?? 1) * (definition?.gain ?? 1))
      return heard
    }
    const voice = loop
      ? undefined
      : voices.start(id, context.currentTime, options.pitch ?? definition?.pitchSpread ?? pitchSpread)
    if (!loop && !voice) return
    const stereo = position2D || spatial || loop
    const startedSound = source(buffer, volume, options.bus ?? definition?.bus ?? 'effects', stereo ? pan : undefined)
    const { node } = startedSound
    node.loop = loop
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
    monitor?.simple(
      id,
      options.bus ?? definition?.bus ?? 'effects',
      (options.volume ?? 1) * (definition?.gain ?? 1),
      startedSound,
    )
    return heard
  }

  const directors = {
    music: createTrackPlayer(context, buses, countStart),
    background: createTrackPlayer(context, buses, countStart),
  }
  function settle() {
    const now = context.currentTime
    directors.music.settle(now)
    directors.background.settle(now)
    for (const player of interactive.values()) player.settle(now)
  }
  function stop(id: string): void {
    interactive.get(id)?.dispose()
    interactive.delete(id)
    for (const node of playing.get(id) ?? []) {
      node.stop()
      if (inspecting) stops.get(node as AudioBufferSourceNode)?.()
    }
    playing.delete(id)
    repeating.delete(id)
    looping.delete(id)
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
      const tick = simulation ? gameTick(simulation) : 0
      if (simulation !== lastSimulation || tick < lastTick) {
        buses.resetPools()
        for (const id of repeating.keys()) stop(id)
        for (const id of interactive.keys()) stop(id)
      }
      buses.updateQualities(simulation ? (name) => simulation.plan.audioQuality?.(simulation, name) : undefined)
      lastTick = tick
      lastSimulation = simulation
      const host = own ?? (simulation && hostOf(simulation.state))
      if (host) monitor?.attach(host)
      const listener2D = host && takeListener2D(host)
      const listener3D = host && takeListener3D(host)
      const heard: Heard[] = []
      settle()
      for (const asked of takeSounds(simulation)) {
        if ('track' in asked) {
          const player = directors[asked.track]
          if (asked.id === undefined) player.stop(context.currentTime)
          else
            player.play(asked.id, asked.options, asked.tick ?? tick, context.currentTime, {
              bus: asked.track,
              track: true,
            })
        } else {
          const item = play(asked.id, asked.options, listener2D, listener3D, asked.tick)
          if (item) heard.push(item)
        }
      }
      return heard
    },
    /** A loaded sound's own samples, by its id: what a saved video of a replay mixes its sound from. */
    buffer: (id: string): AudioBuffer | undefined => bufferOf(id),
    stop,
    setGain: buses.setGain,
    settings: buses.settings,
    mute: buses.mute,
    gain: buses.gain,
    /** How many sounds have started since this was made: what the tests and `?debug` read. */
    played: (): number => started,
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
