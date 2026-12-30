import type { Loaded } from '../check-words/words.ts'
import type { FilterEntry } from '@automataframework/core'

export function filterNotes(file: Loaded, say: (message: string) => void) {
  const { filters = [] } = file.value as { filters?: readonly FilterEntry[] }
  const active = filters.filter((entry) => entry.on)
  const palette = active.findIndex((entry) => entry.name === 'paletteSnap')
  if (
    palette >= 0 &&
    active
      .slice(palette + 1)
      .some(
        ({ name, settings }) =>
          name === 'pixel' && typeof settings === 'object' && settings && 'fit' in settings && settings.fit === 'sharp',
      )
  )
    say('Note: ' + file.path + ' Put paletteSnap after pixel with sharp scaling to avoid blending palette colours.')
  return active
}
