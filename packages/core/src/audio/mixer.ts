import type { AudioBusLayout } from '../audio-content/layout.ts'
import type { SoundFile } from '../audio-content/sound.ts'
import { createBuses } from '../audio-sources/buses.ts'
import { createPlayback } from '../audio-sources/mixer.ts'
import { busEffects } from './effects/bus.ts'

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
  return { ...routedBuses(context, buffer, layout), ...createPlayback(context, definitions, buffer) }
}

export function routedBuses(
  context: BaseAudioContext,
  buffer: (id: string) => AudioBuffer | undefined,
  layout?: AudioBusLayout,
) {
  const effects = busEffects(context, buffer)
  const buses = createBuses(context, layout, effects.connect)
  effects.refresh()
  return {
    ...buses,
    refresh: effects.refresh,
    dispose() {
      buses.dispose()
      effects.dispose()
    },
  }
}
