import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseJson, type Manifest, type Problem, type Path } from '@automataframework/core'
import type { Loaded } from '../check-words/words.ts'

type Slice = {
  edges: Record<'left' | 'right' | 'top' | 'bottom', number>
  picture: string
  states?: Record<string, string>
}
type Panel = { skin?: string; items?: Panel[] }

function dimensions(data: Buffer): [number, number] | undefined {
  if (data.toString('hex', 0, 8) === '89504e470d0a1a0a' && data.toString('ascii', 12, 16) === 'IHDR')
    return [data.readUInt32BE(16), data.readUInt32BE(20)]
  if (data.toString('ascii', 0, 3) === 'GIF') return [data.readUInt16LE(6), data.readUInt16LE(8)]
  if (data.toString('ascii', 8, 12) === 'WEBP') {
    switch (data.toString('ascii', 12, 16)) {
      case 'VP8X':
        return [1 + data.readUIntLE(24, 3), 1 + data.readUIntLE(27, 3)]
      case 'VP8L':
        return [1 + (data.readUInt32LE(21) & 16383), 1 + ((data.readUInt32LE(21) >>> 14) & 16383)]
      case 'VP8 ':
        return [data.readUInt16LE(26) & 16383, data.readUInt16LE(28) & 16383]
    }
  }
  if (data.readUInt16BE(0) === 0xffd8) {
    let at = 2
    while (data[at] === 0xff) {
      while (data[at] === 0xff) at++
      const marker = data[at++]!
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
      if (marker === 0xda || marker === 0xd9) break
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return [data.readUInt16BE(at + 5), data.readUInt16BE(at + 3)]
      const length = data.readUInt16BE(at)
      if (length < 2) break
      at += length
    }
  }
  const svg = /<svg\s[^>]*>/.exec(data.toString('utf8', 0, 4096))?.[0]
  if (svg) {
    const dimension = (key: string) => Number(new RegExp('\\s' + key + '=["\'](\\d+)(?:px)?["\']').exec(svg)?.[1])
    return [dimension('width'), dimension('height')]
  }
}

const skins = (file?: Loaded) => (file?.value as { skins?: Record<string, Slice> } | undefined)?.skins ?? {}

export function skinProblems(cwd: string, manifest: Manifest, files: Loaded[]) {
  const problems: Problem[] = []
  const themes = files.filter((file) => file.kind === 'theme')
  const names = new Set(Object.keys(skins(themes[0])))
  for (const file of files.filter((one) => one.kind === 'screen')) {
    const source = parseJson(file.text)
    if (!source.ok) continue
    const { lineOf } = source
    function visit(panel: Panel, path: Path) {
      if (panel.skin && !names.has(panel.skin))
        problems.push({
          file: file.path,
          line: lineOf([...path, 'skin']),
          message: 'Unknown skin "' + panel.skin + '".',
          fix: 'Name a skin from the theme or remove "skin".',
        })
      panel.items?.forEach((item, index) => visit(item, [...path, 'items', index]))
    }
    visit(file.value as Panel, [])
  }
  for (const file of themes) {
    const source = parseJson(file.text)
    if (!source.ok) continue
    for (const [name, slice] of Object.entries(skins(file))) {
      if (!slice?.edges) continue // The schema reports missing edges.
      const size = (id: string, path: Path) => {
        const asset = manifest.assets.find((item) => item.id === id && item.kind === 'image')
        if (asset) {
          try {
            const pixels = dimensions(readFileSync(join(cwd, 'public', asset.path)))
            if (pixels?.every((value) => value > 0)) return pixels
          } catch {
            // Missing files and truncated headers both fail at the reference in the theme.
          }
        }
        problems.push({
          file: file.path,
          line: source.lineOf(['skins', name, ...path]),
          message: 'Cannot read skin picture "' + id + '".',
          fix: 'List an image with pixel dimensions and include its file.',
        })
      }
      const base = size(slice.picture, ['picture'])
      const { left, right, top, bottom } = slice.edges
      if (base && (left + right >= base[0] || top + bottom >= base[1]))
        problems.push({
          file: file.path,
          line: source.lineOf(['skins', name, 'edges']),
          message: 'Skin "' + name + '" edges leave no centre in its ' + base.join(' × ') + ' picture.',
          fix: 'Leave at least one pixel between opposite edges.',
        })
      for (const [state, id] of Object.entries(slice.states ?? {})) {
        const path = ['states', state]
        const actual = size(id, path)
        if (base && actual && (actual[0] !== base[0] || actual[1] !== base[1]))
          problems.push({
            file: file.path,
            line: source.lineOf(['skins', name, ...path]),
            message: `Skin "${name}" uses "${id}" (${actual.join(' × ')}) for ${state}.`,
            fix: `Use the same size as "${slice.picture}" (${base.join(' × ')} pixels).`,
          })
      }
    }
  }
  return problems
}
