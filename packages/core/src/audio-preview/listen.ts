import type { SimulationHost } from '../world/host.ts'
import { placeSound2D } from '../requests/position.ts'
import { placeSound3D } from '../requests/sound-position-3d.ts'
import type { Place } from '../view/stage.ts'
import type { SoundFile } from '../audio-content/sound.ts'
import { type AudioBusLayout, checkBusRoutes, originalBuses } from '../audio-content/layout.ts'
import { direction3D, movePanner, type Panner } from '../audio-sources/panning.ts'
import type { Mixer } from '../audio-sources/mixer.ts'
import { levelsAt, routes, stops, type Route, type Location, type Playing } from '../audio-sources/observation.ts'
import { previewPage, type HeardSound } from '../preview-ports/types.ts'
import { audition } from './play.ts'

function spatial(location?: Location, ear?: Place) {
  if (location) {
    const { options, listener2D, listener3D } = location
    const { position2D, position3D, reach } = options
    if (position2D && (listener2D || ear))
      return placeSound2D(position2D, ear ? { width: listener2D?.width ?? 900, position2D: ear } : listener2D!, reach)
    if (position3D && (listener3D || ear))
      return placeSound3D(
        position3D,
        ear
          ? {
              position3D: { x: ear.x, y: ear.y, z: 'z' in ear ? ear.z : 0 },
              forward3D: listener3D?.forward3D ?? { x: 0, y: 0, z: -1 },
              up3D: listener3D?.up3D ?? { x: 0, y: 1, z: 0 },
            }
          : listener3D!,
        reach,
      )
  }
  return { gain: 1, pan: 0 }
}

export function listening(
  context: BaseAudioContext,
  definitions: ReadonlyMap<string, SoundFile>,
  buffer: (id: string) => AudioBuffer | undefined,
  mixer: Mixer,
  started: () => void,
  walls: {
    location(): Location | undefined
    factor(node: AudioBufferSourceNode): number
    moveEar(place: Place | undefined): void
  },
  layout?: AudioBusLayout,
) {
  const rows: AudioBusLayout['buses'] = layout && !checkBusRoutes(layout).length ? layout.buses : originalBuses
  type Live = { read(): HeardSound | undefined; move(): void; update(location: Location, level: number): void }
  const live = new Map<AudioBufferSourceNode, Live>()
  const ears = new Map<object, Place>()
  let serial = 0
  let page: ReturnType<typeof previewPage> | undefined
  function start(route: Route, location: Location | undefined, playing: Playing) {
    const { node, sound, gain } = playing
    const id = String(++serial)
    const file = definitions.get(sound)?.gain ?? 1
    let distance = spatial(location).gain
    let level = playing.level
    let end = playing.end
    function move() {
      if (!location?.options.position2D && !location?.options.position3D) return
      const { panner } = playing
      const ear = [...ears.values()].at(-1)
      const next = spatial(location, ear)
      distance = next.gain
      gain?.gain.setValueAtTime(level * distance, context.currentTime)
      if (panner && 'pan' in panner) panner.pan.setValueAtTime(next.pan, context.currentTime)
      else if (panner && location.listener3D && location.options.position3D) {
        const listener = location.listener3D
        const position3D = ear ? { x: ear.x, y: ear.y, z: 'z' in ear ? ear.z : 0 } : listener.position3D
        movePanner(panner, direction3D(location.options.position3D, { ...listener, position3D }), context.currentTime)
      }
    }
    function read(): HeardSound | undefined {
      if (context.currentTime < playing.at || context.currentTime >= end) return
      let bus = 1,
        player = 1,
        quieter = 1
      let row = rows.find((item) => item.id === route.bus)
      while (row) {
        bus *= row.gain ?? 1
        const share = page?.quieter?.(row.setting ?? row.id) ?? 1
        quieter *= share
        player *= mixer.gain(row.id) / ((row.gain ?? 1) * share || 1)
        row = row.id === 'master' ? undefined : rows.find((item) => item.id === (row!.to ?? 'master'))
      }
      const controls = route.gains.reduce(
        (total, part) => total * (levelsAt.get(part.gain)?.(context.currentTime) ?? part.gain.value),
        1,
      )
      const fadeIn = playing.fade ? (context.currentTime - playing.at) / playing.fade : 1
      const fadeOut = playing.fadeOut ? (playing.end - context.currentTime) / playing.fadeOut : 1
      const actual = level * Math.min(1, fadeIn, fadeOut)
      // A source can boost gain above full scale. Include the output ceiling in the attenuation.
      const wall = walls.factor(node)
      const product = actual * controls * distance * bus * quieter * player * wall
      if (product > 1) quieter /= product * (1 + Number.EPSILON)
      const why: HeardSound['why'] = [
        { what: 'file', factor: file },
        { what: 'row', factor: (actual * controls) / (file || 1) },
        { what: 'distance', factor: distance },
        { what: 'bus', factor: bus },
        { what: 'quieter', factor: quieter },
        { what: 'player', factor: player },
        ...(wall < 1 ? [{ what: 'wall' as const, factor: wall }] : []),
      ]
      const loudness = why.reduce((total, item) => total * item.factor, 1)
      const at = location?.options.position2D ?? location?.options.position3D
      return { id, sound, bus: route.bus, loudness, why, ...(at && { at }) }
    }
    live.set(node, {
      read,
      move,
      update(next, volume) {
        location = next
        level = volume
        distance = spatial(location).gain
        if (ears.size) move()
      },
    })
    stops.set(node, (time = 0) => {
      end = Math.min(time, end)
      if (end <= context.currentTime) live.delete(node)
    })
    node.addEventListener('ended', () => live.delete(node))
    if (ears.size) move()
  }
  for (const { id } of rows) routes.set(mixer.output(id), { bus: id, gains: [], location: walls.location, start })
  const audio: NonNullable<ReturnType<typeof previewPage>['audio']> = {
    heard: () => [...live.values()].map((item) => item.read()).filter((item) => item !== undefined),
    open(simulation) {
      const { play, stop } = audition(context, definitions, buffer, mixer, simulation, started)
      const owner = {}
      function moveEar(place: Place | null) {
        ears.delete(owner)
        if (place) ears.set(owner, place)
        walls.moveEar([...ears.values()].at(-1))
        for (const item of live.values()) item.move()
      }
      function close() {
        stop()
        if (ears.has(owner)) moveEar(null)
      }
      return { play, moveEar, close }
    },
  }
  return {
    dispose() {
      if (page?.audio === audio) delete page.audio
      for (const node of live.keys()) node.stop()
      live.clear()
      ears.clear()
    },
    attach(own: SimulationHost) {
      page = previewPage(own)
      page.audio = audio
    },
    update(node: AudioBufferSourceNode, level: number) {
      const current = walls.location()
      if (current) live.get(node)?.update(current, level)
    },
    simple(
      sound: string,
      bus: string,
      level: number,
      voice: { node: AudioBufferSourceNode; gain: GainNode; panner: Panner | undefined },
    ) {
      start(routes.get(mixer.output(bus))!, walls.location(), {
        node: voice.node,
        gain: voice.gain,
        get panner() {
          return voice.panner
        },
        sound,
        level,
        at: context.currentTime,
        end: voice.node.loop
          ? Infinity
          : context.currentTime + voice.node.buffer!.duration / voice.node.playbackRate.value,
      })
    },
  }
}
