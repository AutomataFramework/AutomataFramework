import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export type MessageFile = { area: string; name: string }

/** Where a file of an area is, from the project folder. The top of `messages/` is the area with the empty name. */
export const fileOf = (area: string, name: string): string =>
  area ? `messages/${area}/${name}.json` : `messages/${name}.json`

function filesIn(folder: string, area = ''): MessageFile[] {
  return readdirSync(join(folder, area), { withFileTypes: true })
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      if (entry.isDirectory()) return filesIn(folder, area ? `${area}/${entry.name}` : entry.name)
      return entry.name.endsWith('.json') ? [{ area, name: entry.name.slice(0, -'.json'.length) }] : []
    })
}

/** The game's words, one file for each language of an area, and the notes for its translators in `notes.json`. */
export function messageFiles(cwd: string): { words: MessageFile[]; notes: MessageFile[] } {
  const folder = join(cwd, 'messages')
  const files = existsSync(folder) ? filesIn(folder) : []
  return { words: files.filter(({ name }) => name !== 'notes'), notes: files.filter(({ name }) => name === 'notes') }
}
