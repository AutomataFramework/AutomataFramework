import { palette, paletteList } from '../kinds/palette.ts'
import { isObject } from '../lib/json.ts'
import { contentValue } from './read.ts'

/**
 * A path is relative to the requesting file. A content id always uses the public manifest.
 * @param name - Palette ID or path.
 * @param resurrect64 - Built-in palette colours.
 * @param read - Reads a local or public resource.
 */
export function resolvePalette(
  name: string,
  resurrect64: readonly string[],
  read: (path: string, from: 'local' | 'public') => unknown,
): readonly string[] {
  if (name === 'resurrect64') return resurrect64
  function file(path: string, from: 'local' | 'public') {
    if (!/^(?:[\w.-]+\/)*[\w.-]+\.json$/.test(path) || path.split('/').includes('..'))
      throw Error('Choose a local palette JSON file.')
    return read(path, from)
  }
  if (name.endsWith('.json')) {
    const value = file(name, 'local')
    if (isObject(value) && 'kind' in value) return contentValue(palette, value).colours
    const colours = isObject(value) ? value.colours : value
    return paletteList.parse(colours)
  }
  const manifest = file('automata.json', 'public')
  const rows = isObject(manifest) ? manifest.content : undefined
  const row = Array.isArray(rows) && rows.find((item) => item?.kind === 'palette' && item.id === name)
  if (typeof row?.path !== 'string') throw Error('No palette named "' + name + '" is listed.')
  const data = contentValue(palette, file(row.path, 'public'))
  if (data.id !== name) throw Error('The palette id does not match the manifest.')
  return data.colours
}
