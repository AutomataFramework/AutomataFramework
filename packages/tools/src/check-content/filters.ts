import type { Loaded } from '../check-words/words.ts'
import { reservedFilterNames, type FilterEntry } from '@automataframework/core'

export function filterNotes(file: Loaded, say: (message: string) => void) {
  const { filters: entries = [] } = file.value as { filters?: readonly FilterEntry[] }
  for (const name of reservedFilterNames)
    if (entries.some((entry) => entry.name === name))
      say('Note: ' + file.path + ' The filter "' + name + '" is reserved and draws nothing yet.')
  return entries.filter((entry) => !reservedFilterNames.some((name) => name === entry.name))
}
