import { createAudio } from '@automataframework/core/browser'
import type { Settings } from '../settings/settings.ts'

/** The Sound screen's sliders and Mute set the buses. Gives back the gain reader, or nothing with no Web Audio. */
export function connectSound(settings: {
  subscribe(listener: (all: Settings) => void): () => void
}): ((bus: string) => number) | undefined {
  try {
    const audio = createAudio()
    settings.subscribe((all) => {
      audio.setGain('master', all.master / 100)
      audio.setGain('music', all.music / 100)
      audio.setGain('effects', all.effects / 100)
      audio.mute(all.mute)
    })
    return (bus) => audio.gain(bus)
  } catch {
    // A browser with no Web Audio plays the game without sound.
    return undefined
  }
}
