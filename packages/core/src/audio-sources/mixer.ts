import type { AudioBusLayout } from '../audio-content/layout.ts'
import type { SoundFile } from '../audio-content/sound.ts'
import { createBuses } from './buses.ts'
import { soundPlanner } from './plan.ts'
import { scheduleSound } from './schedule.ts'

/** Each live game and each replay export owns its bus nodes and pool history. */
export function createSoundMixer(
  context: BaseAudioContext,
  definitions: ReadonlyMap<string, SoundFile>,
  buffer: (id: string) => AudioBuffer | undefined,
  layout?: AudioBusLayout,
) {
  const previous = new Map<string, string>()
  return {
    ...createBuses(context, layout),
    plan: soundPlanner(definitions, buffer, previous),
    resetPools: () => previous.clear(),
    schedule: (plan: Parameters<typeof scheduleSound>[1], play: Parameters<typeof scheduleSound>[2]) =>
      scheduleSound(context, plan, play),
  }
}
