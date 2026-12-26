import type { Entity } from 'koota'
import { playingClip2D } from '../world/traits.ts'
import type { Simulation, SimulationView } from '../engine/types.ts'
import { gameTick } from '../numbers/timers.ts'
import { clip2D } from './clip.ts'

/** Save only the start tick. Replaying, loading and drawing twice all select the same picture. */
export function playClip2D(simulation: Simulation, entity: Entity, clip: string): void {
  simulation.content(clip2D, clip)
  const playback = { id: clip, since: gameTick(simulation) }
  if (entity.has(playingClip2D)) entity.set(playingClip2D, playback)
  else entity.add(playingClip2D(playback))
}

export function clipPicture2D(
  simulation: SimulationView | Simulation,
  entity: Entity | { id: string; since: number },
): string | undefined {
  const playing = typeof entity === 'number' ? entity.get(playingClip2D) : entity
  if (!playing) return
  const { frames, loop } = simulation.content(clip2D, playing.id)
  let elapsed = gameTick(simulation) - playing.since
  if (loop) elapsed %= frames.reduce((total, frame) => total + frame.ticks, 0)
  for (const { picture, ticks } of frames) {
    if (elapsed < ticks) return picture
    elapsed -= ticks
  }
  return frames.at(-1)!.picture
}
