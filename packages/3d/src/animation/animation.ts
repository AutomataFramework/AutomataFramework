import {
  animationPlayback,
  applyPropertyTracks,
  hostOf,
  type AnimationFile3D,
  type BlendSpace3D,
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
import { triangulate, weights } from './blend.ts'
import { corrections } from './modifiers.ts'
import { rig3D } from '../rig/rig.ts'
import { clipLayer3D, clips3D, pose3D, poseFigure3D, type ClipLayer3D } from '../rig/pose.ts'
import { motionKinds3D, type ClipFile3D } from '../figure-content/motion.ts'
import { loaded, playClip3D } from '../figure-content/play.ts'

function cross(
  simulation: Simulation,
  entity: Entity,
  id: string,
  before: number,
  after: number,
  length: number,
  loop: boolean,
  position = after,
) {
  const { framesPerSecond, markers, propertyTracks } = simulation.content<ClipFile3D>('clip3D', id)
  applyPropertyTracks(simulation, entity, propertyTracks, position, length, loop, framesPerSecond / ticksPerSecond)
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
  for (const sample of layer.previous.samples ?? []) sample.ticks++
  layer.weight = clamp(1 - --layer.remaining / layer.blend)
  if (!layer.remaining) delete layer.previous
}

const meshes = Symbol('animation meshes')
function spacesFor(simulation: Simulation, file: AnimationFile3D) {
  const { parts } = hostOf(simulation.entities)
  let cache = parts.get(meshes) as
    WeakMap<AnimationFile3D, Map<string, { space: BlendSpace3D; mesh: ReturnType<typeof triangulate> }>> | undefined
  if (!cache) parts.set(meshes, (cache = new WeakMap()))
  let spaces = cache.get(file)
  if (!spaces) {
    spaces = new Map(file.blendSpaces!.map((space) => [space.id, { space, mesh: triangulate(space) }]))
    cache.set(file, spaces)
  }
  return spaces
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
    const playback = entity.get(animationPlayback)
    const animation =
      playback?.kind === 'animation3D' ? simulation.content(motionKinds3D.animation3D, playback.id) : undefined
    const spaces = animation?.blendSpaces && spacesFor(simulation, animation)
    const animated = stepAnimation(
      simulation,
      entity,
      'animation3D',
      ({ state, before, at, change }, index, joints) => {
        const field = spaces?.get(state.clip)
        const file = simulation.content(motionKinds3D.clip3D, field?.space.points[0]?.clip ?? state.clip)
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
        if (field) {
          const { space, mesh } = field
          const values = playback!.values
          const shares = weights(space, mesh, Number(values[space.x]), space.y ? Number(values[space.y]) : 0)
          layer.samples = space.points.map((point) => {
            const source = simulation.content(motionKinds3D.clip3D, point.clip)
            const clip = clips.has(source.id) ? source.id : source.source.clip
            const duration = clips.get(clip)!.seconds * ticksPerSecond
            const ratio = space.sync && length ? duration / length : 1
            const repeat = space.sync ? loop : (state.loop ?? source.loop)
            const weight = shares[point.id]!
            if (weight)
              cross(simulation, entity, source.id, before < 0 ? -1 : before * ratio, at * ratio, duration, repeat)
            const sample: ClipLayer3D = { clip, weight, ticks: at, speed: ratio, loop: repeat }
            if (joints) sample.joints = joints
            return sample
          })
        } else cross(simulation, entity, file.id, before, at, length, loop)
        return { length, loop }
      },
    )
    for (const layer of layers) {
      if (layer.managed || !files.includes(layer.clip)) continue
      const length = clips.get(layer.clip)!.seconds * ticksPerSecond
      const tick = gameTick(simulation)
      const before = layer.markerTick === undefined ? -1 : (tick - layer.markerTick - 1) * layer.speed
      layer.markerTick ??= tick
      cross(
        simulation,
        entity,
        layer.clip,
        before,
        (tick - layer.markerTick) * layer.speed,
        length,
        layer.loop,
        layer.ticks * layer.speed,
      )
    }
    if (animated) {
      const { root, matrices } = entity.get(pose3D)!
      const pose = [clipLayer3D(clips, layers)]
      if (animation?.modifiers?.length)
        pose.push(corrections(simulation, entity, animation.modifiers, playback!.values, matrices))
      poseFigure3D(rig, pose, new Float32Array(root), matrices)
    }
  }
}
