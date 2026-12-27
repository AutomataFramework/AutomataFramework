import { inspecting } from '../preview-ports/enabled.ts'
import { levelsAt } from './observation.ts'
import { clamp, inverseLerp } from '../numbers/numbers.ts'
import type { AudioBusLayout } from '../audio-content/layout.ts'
import type { SoundFile } from '../audio-content/sound.ts'
import { createBuses } from './buses.ts'
import { soundPlanner } from './plan.ts'
import { scheduleSound } from './schedule.ts'

/**
 * Each live game and each replay export owns its bus nodes and pool history.
 * @param context - Audio graph owner.
 * @param definitions - Sound definitions by ID.
 * @param buffer - Looks up decoded audio by ID.
 * @param layout - Bus routing configuration.
 */
export function createSoundMixer(
  context: BaseAudioContext,
  definitions: ReadonlyMap<string, SoundFile>,
  buffer: (id: string) => AudioBuffer | undefined,
  layout?: AudioBusLayout,
) {
  return { ...createBuses(context, layout), ...createPlayback(context, definitions, buffer) }
}

// A preview shares the live outputs but owns its own pool history and quality controls.
export function createPlayback(
  context: BaseAudioContext,
  definitions: ReadonlyMap<string, SoundFile>,
  buffer: (id: string) => AudioBuffer | undefined,
) {
  const previous = new Map<string, string>()
  const controls = new Set<() => void>()
  let quality: ((name: string) => number | boolean | undefined) | undefined
  function control(node: GainNode, clip: Parameters<typeof scheduleSound>[1]['clips'][number]) {
    let level: number | undefined
    function update() {
      let gain = 1
      for (const { quality: name, from = 0, to = 1 } of clip.controls) {
        const value = name && quality?.(name)
        if (typeof value === 'number') gain *= clamp(inverseLerp(from, to, value))
      }
      if (level !== gain) node.gain.setValueAtTime(gain, context.currentTime)
      level = gain
    }
    update()
    if (inspecting) levelsAt.set(node.gain, () => level ?? 1)
    controls.add(update)
    return () => controls.delete(update)
  }
  return {
    updateQualities(read: typeof quality) {
      quality = read
      for (const update of controls) update()
    },
    plan: soundPlanner(definitions, buffer, previous),
    resetPools: () => previous.clear(),
    schedule: (plan: Parameters<typeof scheduleSound>[1], play: Parameters<typeof scheduleSound>[2]) =>
      scheduleSound(context, plan, { ...play, control }),
  }
}
