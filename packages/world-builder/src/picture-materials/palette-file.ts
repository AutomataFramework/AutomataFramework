import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readPalette3D, resurrect64, type Palette3D } from './palette.ts'

/**
 * Loads a named palette relative to a directory.
 * @param name - Palette reference.
 * @param directory - Directory containing the palette.
 */
export function loadPalette3D(name: string, directory = '.'): Palette3D {
  if (name === 'resurrect64') return resurrect64
  if (!/^(?:[\w.-]+\/)*[\w.-]+\.json$/.test(name)) throw Error('Choose a local palette JSON file.')
  let file = directory
  for (const part of name.split('/')) {
    file = join(file, part)
    if (part === '..' || lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() !== false)
      throw Error('Choose a local palette JSON file without symbolic links.')
  }
  if (!lstatSync(file).isFile()) throw Error('Choose a palette JSON file.')
  const result = readPalette3D(readFileSync(file, 'utf8'), name)
  if (result.ok) return result.value
  const { line, message } = result.problems[0]!
  throw Object.assign(Error(name + ' line ' + line + '. ' + message), { problems: result.problems })
}
