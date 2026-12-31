import { inspecting } from '../preview-ports/enabled.ts'
import { listening } from '../audio-preview/listen.ts'
import { stops, type Location } from '../audio-sources/observation.ts'
import type { SoundFile } from '../audio-content/sound.ts'
import { setLoop, source, updateLoop } from './effects/source.ts'
import { placeSource } from './effects/spatial.ts'
import { doppler } from './effects/doppler.ts'
import { soundPort, type Voice } from '../sound-port/occlusion.ts'
import type { Place } from '../view/stage.ts'
import { renderVoice } from './voice/play-voice.ts'
import type { Simulation } from '../engine/types.ts'
import { type SoundOptions, type Heard, type Listener2D, takeListener2D } from '../requests/position.ts'
import { type Listener3D, takeListener3D } from '../requests/sound-position-3d.ts'
import { gameTick } from '../numbers/timers.ts'
import { hostOf, type SimulationHost as GameContext } from '../world/host.ts'
import { createTrackPlayer } from '../audio-tracks/player.ts'
import { takeSounds } from '../requests/queue.ts'
import { seededRandom } from '../numbers/random.ts'
import { createVoices, pitchSpread } from './voices.ts'

import type { AudioBusLayout } from '../audio-content/layout.ts'
import { createPlayback } from '../audio-sources/mixer.ts'
import { routedBuses } from './effects/bus.ts'

type TrackBus = 'music' | 'background'
type TrackLevel = { id: string; level: number }
/** What plays now: the time on the audio clock, each bus's tracks with their own level, and the effects playing. */
export type AudioState = { time: number; tracks: Record<TrackBus, TrackLevel[]>; effects: number }

/**
 * The live mixer and director. A supplied offline context uses the same nodes for sample comparisons.
 * @param layout - Bus routing configuration.
 * @param supplied - Live or offline audio context owned by the caller.
 */
export function createAudio(layout?: AudioBusLayout, supplied?: AudioContext | OfflineAudioContext) {
  const context = supplied ?? new AudioContext()
  let disposed = false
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
  const gestures = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const
  if (!('length' in context))
    for (const type of gestures) {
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
  let current: Location | undefined
  let ear: Place | undefined
  let port: ReturnType<typeof soundPort>
  const live = new Map<AudioBufferSourceNode, Voice>()
  function apply(voice: Voice) {
    if (port?.apply) port.apply(context, voice, ear)
    else voice.stage?.disconnect(true)
  }
  function refresh(listener2D?: Listener2D, listener3D?: Listener3D) {
    live.forEach((voice) => {
      if (listener2D) voice.location.listener2D = listener2D
      if (listener3D) voice.location.listener3D = listener3D
      apply(voice)
    })
  }
  function release(voice: Voice) {
    voice.stage?.disconnect()
    live.delete(voice.node)
  }
  function place(node: AudioBufferSourceNode, output: AudioNode, location = current) {
    if (!location) return
    const existing = live.get(node)
    if (existing) {
      existing.location = location
      return apply(existing)
    }
    if (!location.options.position2D && !location.options.position3D) return
    const voice = { node, output, location }
    live.set(node, voice)
    node.addEventListener('ended', () => release(voice))
    apply(voice)
  }
  const buses = {
    ...routedBuses(context, bufferOf, layout),
    ...createPlayback(context, definitions, ready, () => {
      // Cycles share the request so listener updates also reach clips scheduled later.
      const location = current
      if (location) return (node, output) => place(node, output, location)
    }),
  }
  const walls = {
    location: () => current && { ...current },
    factor: (node: AudioBufferSourceNode) => live.get(node)?.stage?.factor ?? 1,
    moveEar(position: Place | undefined) {
      ear = position
      refresh()
    },
  }
  const monitor = inspecting ? listening(context, definitions, ready, buses, countStart, walls, layout) : undefined
  type Copy = { stop(): void }
  const connections = new Set<() => void>()
  const playing = new Map<string, Set<Copy>>()
  let lastSimulation: Simulation | undefined
  let lastTick = 0
  const repeating = new Map<string, { id: string; duration: number; gain: number }>()
  /** The sounds looping now, by id: one copy each, so music asked for at the start of every game never stacks. */
  const interactive = new Map<string, ReturnType<typeof createTrackPlayer>>()
  const looping = new Map<string, ReturnType<typeof source>>()
  const voices = createVoices({ random: seededRandom(0x50f7) })
  const sources = new Map<number, AudioBufferSourceNode>()

  function play(...args: Parameters<typeof start>) {
    const [, options = {}, listener2D, listener3D] = args
    current = { options, listener2D, listener3D }
    try {
      return start(...args)
    } finally {
      current = undefined
    }
  }
  function start(
    id: string,
    options: SoundOptions = {},
    listener2D?: Listener2D,
    listener3D?: Listener3D,
    tick = 0,
  ): Heard | undefined {
    if (disposed) return
    const definition = definitions.get(id)
    const now = context.currentTime
    const score = definition?.source?.type === 'interactive' ? definition.source : undefined
    const loop = options.loop === true || !!score
    if (!loop && context.state !== 'running' && !('length' in context)) return
    const repeat = repeating.get(id)
    const placement = placeSource(options, listener2D, listener3D)
    const { gain, pan, distance, radialSpeed } = placement
    const speed = radialSpeed === undefined ? options.playbackRate : doppler(options.playbackRate ?? 1, radialSpeed)
    const selection = definition?.source && !score && !repeat ? buses.plan(id, tick, speed) : undefined
    const first = repeat ?? selection?.clips[0]
    const buffer = definition?.source ? undefined : ready(id)
    const duration = first?.duration ?? buffer?.duration
    if (duration === undefined && !score) return
    const voice =
      !loop && buffer
        ? voices.start(id, now, options.pitch ?? definition?.pitchSpread ?? pitchSpread, definition?.gainSpread)
        : undefined
    if (buffer && !loop && !voice) return
    const level = (options.volume ?? 1) * (first?.gain ?? definition?.gain ?? 1)
    const volume = level * gain * (voice?.gain ?? 1)
    if (score) {
      const player = interactive.get(id) ?? createTrackPlayer(context, buses, countStart)
      player.interactive(score, options.clip, tick, now, {
        bus: options.bus ?? definition?.bus,
        pan,
        volume,
        speed,
      })
      interactive.set(id, player)
      return
    }
    const heard = placement.cue(first?.id ?? id, volume, duration ?? 0)
    if (repeat) return heard
    const copies = playing.get(id) ?? new Set<Copy>()
    playing.set(id, copies)
    if (selection && first) {
      if (loop || selection.loopAt !== undefined) repeating.set(id, first)
      const copy = buses.schedule(selection, {
        at: now,
        volume: (options.volume ?? 1) * gain,
        loop,
        pan,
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
      updateLoop(context, existing, options, volume, placement)
      place(existing.node, existing.gain)
      monitor?.update(existing.node, level)
      return heard
    }
    const bus = options.bus ?? definition?.bus ?? 'effects'
    const startedSound = source(context, buffer, volume, buses.output(bus), pan ?? (loop ? 0 : undefined))
    countStart()
    const { node } = startedSound
    place(node, startedSound.gain)
    copies.add(node)
    if (loop) {
      setLoop(node, definition?.loop)
      startedSound.distance = distance
      if (distance !== undefined) node.playbackRate.value = doppler(options.playbackRate ?? 1, radialSpeed ?? 0)
      looping.set(id, startedSound)
    }
    if (voice) {
      node.playbackRate.value =
        radialSpeed === undefined
          ? (options.playbackRate ?? voice.rate)
          : doppler(options.playbackRate ?? voice.rate, radialSpeed)
      sources.set(voice.voice, node)
      for (const old of voice.evict) sources.get(old)?.stop()
    }
    const disconnect = () => {
      connections.delete(disconnect)
      node.disconnect()
      startedSound.gain.disconnect()
      startedSound.panner?.disconnect()
    }
    connections.add(disconnect)
    node.addEventListener('ended', () => {
      disconnect()
      copies.delete(node)
      if (looping.get(id) === startedSound) looping.delete(id)
      if (voice) {
        voices.end(voice.voice)
        sources.delete(voice.voice)
      }
    })
    node.start()
    monitor?.simple(id, bus, level * (voice?.gain ?? 1), startedSound)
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
      buses.refresh()
    },
    /** Makes a sound ready to play by its id, from the bytes of a sound file. */
    async load(id: string, bytes: ArrayBuffer): Promise<void> {
      sounds.set(id, await context.decodeAudioData(bytes))
      buses.refresh()
    },
    /** Plays what the game whose context is `own` asked for since the last call: sounds, music, background. Once a frame. */
    playQueued(simulation: Simulation | undefined, own?: GameContext): Heard[] {
      if (disposed) return []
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
      const next = soundPort(simulation?.plan ?? host?.plan)
      if (next !== port) {
        port?.listeners?.delete(refresh)
        port = next
        if (port) (port.listeners ??= new Set()).add(refresh)
      }
      refresh(listener2D, listener3D)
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
    /** Stop playback and detach this mixer's nodes and gesture listeners. */
    dispose() {
      if (disposed) return
      disposed = true
      for (const type of gestures) globalThis.removeEventListener?.(type, wake)
      for (const id of playing.keys()) stop(id)
      for (const id of interactive.keys()) stop(id)
      directors.music.dispose()
      directors.background.dispose()
      for (const disconnect of connections) disconnect()
      port?.listeners?.delete(refresh)
      live.forEach(release)
      monitor?.dispose()
      buses.dispose()
      if (!supplied && 'close' in context) void context.close()
    },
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
