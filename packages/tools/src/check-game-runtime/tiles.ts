import { besideOrNext } from '../lib/beside.ts'
import type { Loaded } from '../check-words/words.ts'

export async function tileNotes(cwd: string, files: readonly Loaded[], say: (message: string) => void, look: boolean) {
  const maps = files.filter((file) => file.kind === 'tilemap2D').map((file) => file.value)
  const lighting = await besideOrNext<{ tilemapNotes2D?(scene: unknown, maps: unknown[], look: boolean): string[] }>(
    cwd,
    '@automataframework/2d',
    'light/index',
  )
  for (const file of files) {
    if (file.kind !== 'scene2D') continue
    for (const note of lighting?.tilemapNotes2D?.(file.value, maps, look) ?? []) say('Note: ' + file.path + ': ' + note)
  }
}
