import {
  animationPlayback,
  applyPropertyTracks,
  hostOf,
  type AnimationFile3D,
  type BlendSpace,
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
import { rig as rigComponent } from '../rig/rig.ts'
import { clipLayer, clips as clipComponent, pose as poseComponent, poseFigure, type ClipLayer } from '../rig/pose.ts'
import { motionKinds3D, type ClipFile } from '../figure-content/motion.ts'
import type { Figure } from '../figure-content/read.ts'
import { figureTick, type FigureTick, type PreparedPose, loaded, playClip3D } from '../figure-content/play.ts'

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
  const { framesPerSecond, markers, propertyTracks } = simulation.content<ClipFile>('clip3D', id)
  applyPropertyTracks(simulation, entity, propertyTracks, position, length, loop, framesPerSecond / ticksPerSecond)
  const timed = markers.map(({ id: marker, name, data, frame }) => ({
    id: marker,
    name,
    data,
    at: (frame * ticksPerSecond) / framesPerSecond,
  }))
  fireClipMarkers(simulation, clipMarker3D, entity, id, timed, before, after, length, loop)
}

function blend(layer: ClipLayer) {
  if (!layer.previous || !layer.blend || !layer.remaining) return
  layer.previous.ticks += layer.previous.speed
  for (const sample of layer.previous.samples ?? []) sample.ticks += layer.previous.speed
  layer.weight = clamp(1 - --layer.remaining / layer.blend)
  if (!layer.remaining) delete layer.previous
}

const meshes = Symbol('animation meshes')
function spacesFor(simulation: Simulation, file: AnimationFile3D) {
  const { parts } = hostOf(simulation.entities)
  let cache = parts.get(meshes) as
    WeakMap<AnimationFile3D, Map<string, { space: BlendSpace; mesh: ReturnType<typeof triangulate> }>> | undefined
  if (!cache) parts.set(meshes, (cache = new WeakMap()))
  let spaces = cache.get(file)
  if (!spaces) {
    spaces = new Map(file.blendSpaces!.map((space) => [space.id, { space, mesh: triangulate(space) }]))
    cache.set(file, spaces)
  }
  return spaces
}

function advance(simulation: Simulation, entity: Entity, { clips }: Figure): PreparedPose | undefined {
  const playback = entity.get(animationPlayback)
  if (playback?.kind !== 'animation3D') return
  const animation = simulation.content(motionKinds3D.animation3D, playback.id)
  const spaces = animation.blendSpaces && spacesFor(simulation, animation)
  const { layers } = entity.get(clipComponent)!
  const markers: PreparedPose['markers'] = []
  stepAnimation(simulation, entity, 'animation3D', ({ state, before, at, change, speed, finished }, index, joints) => {
    if (finished) {
      const space = spaces?.get(finished.clip)?.space
      if (space) {
        for (const [pointIndex, point] of space.points.entries()) {
          const sample = layers[index]?.samples?.[pointIndex]
          if (!sample?.weight) continue
          const length = clips.get(sample.clip)!.seconds * ticksPerSecond
          markers.push(() =>
            cross(
              simulation,
              entity,
              point.clip,
              finished.at * sample.speed,
              finished.length * sample.speed,
              length,
              !space.sync && sample.loop,
            ),
          )
        }
      } else
        markers.push(() =>
          cross(simulation, entity, finished.clip, finished.at, finished.length, finished.length, false),
        )
    }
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
    layer.speed = Math.max(0, speed)
    if (before >= 0) blend(layer)
    const length = clips.get(name)!.seconds * ticksPerSecond
    if (field) {
      const { space, mesh } = field
      const values = playback.values
      const shares = weights(space, mesh, Number(values[space.x]), space.y ? Number(values[space.y]) : 0)
      layer.samples = space.points.map((point) => {
        const source = simulation.content(motionKinds3D.clip3D, point.clip)
        const clip = clips.has(source.id) ? source.id : source.source.clip
        const duration = clips.get(clip)!.seconds * ticksPerSecond
        const ratio = space.sync && length ? duration / length : 1
        const repeat = space.sync ? loop : (state.loop ?? source.loop)
        const weight = shares[point.id]!
        if (weight)
          markers.push(() =>
            cross(simulation, entity, source.id, before < 0 ? -1 : before * ratio, at * ratio, duration, repeat),
          )
        const sample: ClipLayer = { clip, weight, ticks: at, speed: ratio, loop: repeat }
        if (joints) sample.joints = joints
        return sample
      })
    } else markers.push(() => cross(simulation, entity, file.id, before, at, length, loop))
    return { length, loop }
  })
  const modifiers = animation.modifiers?.length
    ? [corrections(simulation, entity, animation.modifiers, playback.values, entity.get(poseComponent)!.matrices)]
    : []
  return { markers, modifiers }
}

// A game can pose a figure in update. Deliver its property tracks and markers in late.
export function beginClips3D(simulation: Simulation) {
  if (!contentIds(simulation, motionKinds3D.animation3D).length) return
  const poses: FigureTick['poses'] = new Map()
  const tick: FigureTick = {
    poses,
    prepare(entity, figure) {
      const prepared = poses.get(entity)
      if (prepared) return prepared
      const pose = advance(simulation, entity, figure)
      if (pose) poses.set(entity, pose)
      return pose
    },
  }
  hostOf(simulation.state).parts.set(figureTick, tick)
}

function directClip(files: readonly Pick<ClipFile, 'id' | 'source'>[], name: string, model: string) {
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
  if (!simulation.query(clipComponent).length) return
  const files = contentIds(simulation, motionKinds3D.clip3D).map((id) => simulation.content(motionKinds3D.clip3D, id))
  if (!files.length && !tick) return
  for (const entity of entitiesOf(simulation.entities)) {
    const playing = entity.get(clipComponent)
    if (!playing || !entity.has(rigComponent)) continue
    const { layers } = playing
    const figure = loaded(simulation.entities, entity.get(rigComponent)!.figure)
    const { rig, clips } = figure
    const posed = tick?.poses.has(entity)
    const pending = tick?.prepare(entity, figure)
    if (pending) for (const fire of pending.markers) fire()
    for (const layer of layers) {
      if (layer.managed) continue
      const file = directClip(files, layer.clip, figure.model)
      if (!file) continue
      const length = clips.get(layer.clip)!.seconds * ticksPerSecond
      const now = gameTick(simulation)
      const before = layer.markerTick === undefined ? -1 : (now - layer.markerTick - 1) * layer.speed
      layer.markerTick ??= now
      cross(
        simulation,
        entity,
        file.id,
        before,
        (now - layer.markerTick) * layer.speed,
        length,
        layer.loop,
        layer.ticks * layer.speed,
      )
    }
    if (pending && !posed) {
      const { root, matrices } = entity.get(poseComponent)!
      poseFigure(rig, [clipLayer(clips, layers), ...pending.modifiers], new Float32Array(root), matrices)
    }
  }
}
