import { issuesToProblems } from './issues-to-problems.ts'
import { existsSync, lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { assetSettingsKind, contentKey, resolvePalette, type PixelArtSettings } from '@automataframework/core'
import { resurrect64 } from '@automataframework/art/pixels'

/** Defines the content kind for asset preparation settings. */
export const assetSettings = assetSettingsKind()
export function local(root: string, path: string) {
  if (!contentKey(path).ok) throw Error('Use a path inside public/.')
  let file = root
  for (const part of ['public', ...path.split('/')]) {
    file = join(file, part)
    if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error('Use a file without symbolic links.')
  }
  return file
}
export const settingsKey = (id: string) => assetSettings.path.replace('{id}', id)
export function readSettings(root: string, id: string) {
  const path = local(root, settingsKey(id))
  if (!existsSync(path)) return
  const value = assetSettings.schema.safeParse(JSON.parse(readFileSync(path, 'utf8')))
  if (!value.success) {
    const first = issuesToProblems(settingsKey(id), value.error.issues.slice(0, 1), () => 1)[0]!
    throw Error('Check ' + first.file + ' at ' + first.path.join('.') + '.')
  }
  if (value.data.id !== id) throw Error('Use id "' + id + '" in ' + settingsKey(id) + '.')
  return value.data
}
export function request(root: string, mark?: PixelArtSettings) {
  const { maxColours = 256, cell, palette } = mark ?? {}
  const colours =
    palette &&
    resolvePalette(palette, resurrect64, (key, from) =>
      JSON.parse(readFileSync(local(root, from === 'public' ? key : 'content/assets/' + key), 'utf8')),
    )
  return { maxColours, ...(cell !== undefined && { cell }), ...(colours && { palette: colours }) }
}
