import {
  clamp,
  clipMarker3D,
  contentIds,
  entitiesOf,
  fireClipMarkers,
  gameTick,
  hostOf,
  stepAnimation,
  ticksPerSecond,
  type Entity,
  type Simulation,
} from '@automataframework/core'
import { rig3D } from '../rig/rig.ts'
import { clipLayer3D, clips3D, pose3D, poseFigure3D, type ClipLayer3D } from '../rig/pose.ts'
import { motionKinds3D, type ClipFile3D } from './motion.ts'
import type { Figure3D } from './read.ts'
import { figureTick, type FigureTick, loaded, playClip3D } from './play.ts'

function cross(
  simulation: Simulation,
  entity: Entity,
  id: string,
  before: number,
  after: number,
  length: number,
  loop: boolean,
) {
  const { framesPerSecond, markers } = simulation.content<ClipFile3D>('clip3D', id)
  const timed = markers.map(({ id: marker, name, data, frame }) => ({
    id: marker,
    name,
    data,
    at: (frame * ticksPerSecond) / framesPerSecond,
  }))
  fireClipMarkers(simulation, clipMarker3D, entity, id, timed, before, after, length, loop)
}

function blend(layer: ClipLayer3D) {
  if (!layer.previous || !layer.blend || !layer.remaining) return
  layer.previous.ticks += layer.previous.speed
  layer.weight = clamp(1 - --layer.remaining / layer.blend)
  if (!layer.remaining) delete layer.previous
}

function advance(simulation: Simulation, entity: Entity, { clips }: Figure3D, markers: (() => void)[]) {
  const { layers } = entity.get(clips3D)!
  return stepAnimation(
    simulation,
    entity,
    'animation3D',
    ({ state, before, at, change, speed, finished }, index, joints) => {
      if (finished)
        markers.push(() =>
          cross(simulation, entity, finished.clip, finished.at, finished.length, finished.length, false),
        )
      const file = simulation.content(motionKinds3D.clip3D, state.clip)
      const name = clips.has(file.id) ? file.id : file.source.clip
      const loop = state.loop ?? file.loop
      if (before < 0) {
        const previous = layers[index]
        const duration = change?.blendTicks
        // An interrupted fade keeps just the outgoing clip, even on consecutive triggers.
        if (previous && duration) {
          delete previous.previous
          previous.weight = 1
        }
        playClip3D(
          simulation.entities,
          entity,
          name,
          {
            managed: true,
            loop,
            ...(joints && { joints }),
            ...(previous && duration && { previous, blend: duration, remaining: duration, weight: 0 }),
          },
          index,
        )
      }
      const layer = layers[index]!
      layer.ticks = at
      layer.speed = Math.max(0, speed)
      if (before >= 0) blend(layer)
      const length = clips.get(name)!.seconds * ticksPerSecond
      markers.push(() => cross(simulation, entity, file.id, before, at, length, loop))
      return { length, loop }
    },
  )
}

// A game can pose a figure in update. Sample its clip there once, but deliver markers in late.
export function beginClips3D(simulation: Simulation) {
  if (!contentIds(simulation, motionKinds3D.animation3D).length) return
  const markers: FigureTick['markers'] = new Map()
  const tick: FigureTick = {
    markers,
    prepare(entity, figure) {
      if (markers.has(entity)) return
      const pending: (() => void)[] = []
      if (advance(simulation, entity, figure, pending)) markers.set(entity, pending)
    },
  }
  hostOf(simulation.state).parts.set(figureTick, tick)
}

function directClip(files: readonly Pick<ClipFile3D, 'id' | 'source'>[], name: string, model: string) {
  return (
    files.find((file) => file.id === name) ??
    files.find((file) => file.source.clip === name && file.source.model === model) ??
    files.find((file) => file.source.clip === name)
  )
}

export function stepClips3D(simulation: Simulation) {
  const { parts } = hostOf(simulation.state)
  const tick = parts.get(figureTick) as FigureTick | undefined
  parts.delete(figureTick)
  if (!simulation.query(clips3D).length) return
  const files = contentIds(simulation, motionKinds3D.clip3D).map((id) => simulation.content(motionKinds3D.clip3D, id))
  if (!files.length && !tick) return
  for (const entity of entitiesOf(simulation.entities)) {
    const playing = entity.get(clips3D)
    if (!playing || !entity.has(rig3D)) continue
    const { layers } = playing
    const figure = loaded(simulation.entities, entity.get(rig3D)!.figure)
    const { rig, clips } = figure
    const posed = tick?.markers.has(entity)
    tick?.prepare(entity, figure)
    const pending = tick?.markers.get(entity)
    if (pending) for (const fire of pending) fire()
    for (const layer of layers) {
      if (layer.managed) continue
      const file = directClip(files, layer.clip, figure.model)
      if (!file) continue
      const length = clips.get(layer.clip)!.seconds * ticksPerSecond
      const now = gameTick(simulation)
      const before = layer.markerTick === undefined ? -1 : (now - layer.markerTick - 1) * layer.speed
      layer.markerTick ??= now
      cross(simulation, entity, file.id, before, (now - layer.markerTick) * layer.speed, length, layer.loop)
    }
    if (pending && !posed) {
      const { root, matrices } = entity.get(pose3D)!
      poseFigure3D(rig, [clipLayer3D(clips, layers)], new Float32Array(root), matrices)
    }
  }
}
