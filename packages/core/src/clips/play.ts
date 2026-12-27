import { rendererHost } from '../simulation/renderer.ts'
import { previewPage } from '../preview-ports/types.ts'
import { inspecting } from '../preview-ports/enabled.ts'
import { applyPropertyTracks } from './properties.ts'
import type { Entity } from 'koota'
import { animationPlayback, playingClip2D } from '../world/traits.ts'
import type { Renderer, Simulation, SimulationView } from '../engine/types.ts'
import { gameTick } from '../numbers/timers.ts'
import { entitiesOf } from '../snapshot/snapshot.ts'
import { clip2D, type Clip2D } from './clip.ts'
import { stepAnimation } from './machine.ts'
import { clipMarker2D, fireClipMarkers } from './markers.ts'

function start(simulation: Simulation, entity: Entity, clip: string) {
  const playback = { id: clip, since: gameTick(simulation) }
  if (entity.has(playingClip2D)) entity.set(playingClip2D, playback)
  else entity.add(playingClip2D(playback))
}

/** Start a sprite clip from its first frame, replacing any active 2D animation.
 * @param simulation - Running game.
 * @param entity - Entity to animate.
 * @param clip - Clip content id.
 * @example `playClip2D(simulation, actor, 'walk')`
 */
export function playClip2D(simulation: Simulation, entity: Entity, clip: string): void {
  simulation.content(clip2D, clip)
  if (entity.get(animationPlayback)?.kind === 'animation2D') entity.remove(animationPlayback)
  start(simulation, entity, clip)
}

type Reading = Simulation | SimulationView
function timeline(simulation: Reading, clip: string) {
  const file = simulation.content<Clip2D>('clip2D', clip)
  const times = new Map<string, number>()
  let length = 0
  for (const frame of file.frames) {
    times.set(frame.id, length)
    length += frame.ticks
  }
  return {
    file,
    length,
    markers: file.markers.map(({ id, name, data, frame }) => ({ id, name, data, at: times.get(frame)! })),
  }
}
/**
 * Advances 2D clip playback for the simulation.
 * @param simulation - Simulation that owns the state.
 */
export function stepClips2D(simulation: Simulation) {
  if (!simulation.query(playingClip2D).length && !simulation.query(animationPlayback).length) return
  const tick = gameTick(simulation)
  for (const entity of entitiesOf(simulation.entities)) {
    if (
      stepAnimation(simulation, entity, 'animation2D', ({ state, before, at, finished }, index) => {
        if (finished) {
          const { markers, length } = timeline(simulation, finished.clip)
          fireClipMarkers(simulation, clipMarker2D, entity, finished.clip, markers, finished.at, length, length, false)
        }
        const { file, length, markers } = timeline(simulation, state.clip)
        const loop = state.loop ?? file.loop
        if (!index && before < 0) start(simulation, entity, state.clip)
        applyPropertyTracks(simulation, entity, file.propertyTracks, at, length, loop)
        fireClipMarkers(simulation, clipMarker2D, entity, state.clip, markers, before, at, length, loop)
        return { length, loop }
      })
    )
      continue
    const playing = entity.get(playingClip2D)
    if (!playing) continue
    const { file, length, markers } = timeline(simulation, playing.id)
    const at = tick - playing.since
    applyPropertyTracks(simulation, entity, file.propertyTracks, at, length, file.loop)
    fireClipMarkers(simulation, clipMarker2D, entity, playing.id, markers, at - 1, at, length, file.loop)
  }
}

function pictureAt(simulation: Reading, id: string, elapsed: number, repeat?: boolean) {
  const { frames, loop } = simulation.content(clip2D, id)
  if (repeat ?? loop) elapsed %= frames.reduce((total, frame) => total + frame.ticks, 0)
  for (const { picture, ticks } of frames) {
    if (elapsed < ticks) return picture
    elapsed -= ticks
  }
  return frames.at(-1)!.picture
}

/**
 * Looks up the current picture of a 2D clip.
 * @param simulation - Simulation supplying playback time.
 * @param entity - Animated entity or timed clip.
 */
export function clipPicture2D(simulation: Reading, entity: Entity | { id: string; since: number }): string | undefined {
  if (typeof entity === 'number') {
    const machine = entity.get(animationPlayback)
    const layer = machine?.kind === 'animation2D' && machine.layers[0]
    if (layer) return pictureAt(simulation, layer.clip, layer.at, layer.loop)
  }
  const playing = typeof entity === 'number' ? entity.get(playingClip2D) : entity
  if (playing) return pictureAt(simulation, playing.id, gameTick(simulation) - playing.since)
}

/**
 * Resolves pictures for a 2D entity with a fallback image.
 * @param simulation - Simulation supplying playback time.
 * @param entity - Animated entity.
 * @param fallback - Default picture ID.
 * @param renderer - Renderer for preview overrides.
 */
export function clipPictures2D(simulation: Reading, entity: Entity, fallback: string, renderer?: Renderer) {
  if (inspecting && renderer) {
    const pose = previewPage(rendererHost(renderer)).picture
    if (pose?.entity === entity) return pose.frames
  }
  const machine = entity.get(animationPlayback)
  if (machine?.kind === 'animation2D' && machine.layers.length)
    return machine.layers.map((layer) => pictureAt(simulation, layer.clip, layer.at, layer.loop))
  return [clipPicture2D(simulation, entity) ?? fallback]
}
