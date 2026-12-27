import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { resurrect64 } from './resurrect64.ts'

function paletteColours(value: unknown): readonly string[] {
  const list = value && typeof value === 'object' && 'colours' in value ? value.colours : value
  if (!Array.isArray(list) || !list.length) throw Error('Supply a nonempty list of palette colours.')
  return Object.freeze(
    Array.from(list, (colour) => {
      if (typeof colour !== 'string' || !/^#?[\da-f]{6}$/i.test(colour)) throw Error('List palette colours as #rrggbb.')
      return '#' + colour.slice(-6).toLowerCase()
    }),
  )
}

/**
 * Reads a built-in palette, JSON text or a colour list.
 * @param input - Palette name or data.
 */
export function readPalette(input: unknown): readonly string[] {
  if (input === 'resurrect64') return resurrect64
  return paletteColours(typeof input === 'string' ? JSON.parse(input) : input)
}

/**
 * Loads palette colours relative to a directory.
 * @param input - Palette reference or data.
 * @param directory - Base directory for palette files.
 */
export function loadPalette(
  input: string | readonly string[] | { readonly colours: readonly string[] },
  directory = '.',
): readonly string[] {
  if (typeof input !== 'string' || input === 'resurrect64') return readPalette(input)
  const name = input.replaceAll('\\', '/')
  if (!/^(?:[\w.-]+\/)*[\w.-]+\.json$/.test(name)) throw Error('Choose a local palette JSON file.')
  let file = directory
  for (const part of name.split('/')) {
    file = join(file, part)
    if (part === '..' || lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() !== false)
      throw Error('Choose a local palette JSON file without symbolic links.')
  }
  if (!lstatSync(file).isFile()) throw Error('Choose a palette JSON file.')
  return paletteColours(JSON.parse(readFileSync(file, 'utf8')))
}
