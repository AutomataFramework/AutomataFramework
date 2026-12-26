import {
  clamp,
  clipMarker3D,
  contentIds,
  entitiesOf,
  fireClipMarkers,
  gameTick,
  stepAnimation,
  ticksPerSecond,
  type Entity,
  type Simulation,
} from '@automataframework/core'
import { rig3D } from '../rig/rig.ts'
import { clipLayer3D, clips3D, pose3D, poseFigure3D, type ClipLayer3D } from '../rig/pose.ts'
import { motionKinds3D, type ClipFile3D } from './motion.ts'
import { loaded, playClip3D } from './play.ts'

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
  layer.previous.ticks++
  layer.weight = clamp(1 - --layer.remaining / layer.blend)
  if (!layer.remaining) delete layer.previous
}

export function stepClips3D(simulation: Simulation) {
  if (!simulation.query(clips3D).length) return
  const files = contentIds(simulation, motionKinds3D.clip3D)
  if (!files.length && !contentIds(simulation, motionKinds3D.animation3D).length) return
  for (const entity of entitiesOf(simulation.entities)) {
    const playing = entity.get(clips3D)
    if (!playing || !entity.has(rig3D)) continue
    const { layers } = playing
    const { rig, clips } = loaded(simulation.entities, entity.get(rig3D)!.figure)
    const animated = stepAnimation(
      simulation,
      entity,
      'animation3D',
      ({ state, before, at, change }, index, joints) => {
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
        if (before >= 0) blend(layer)
        const length = clips.get(name)!.seconds * ticksPerSecond
        cross(simulation, entity, file.id, before, at, length, loop)
        return { length, loop }
      },
    )
    for (const layer of layers) {
      if (layer.managed || !files.includes(layer.clip)) continue
      const length = clips.get(layer.clip)!.seconds * ticksPerSecond
      const tick = gameTick(simulation)
      const before = layer.markerTick === undefined ? -1 : (tick - layer.markerTick - 1) * layer.speed
      layer.markerTick ??= tick
      cross(simulation, entity, layer.clip, before, (tick - layer.markerTick) * layer.speed, length, layer.loop)
    }
    if (animated) {
      const { root, matrices } = entity.get(pose3D)!
      poseFigure3D(rig, [clipLayer3D(clips, layers)], new Float32Array(root), matrices)
    }
  }
}
