import { cpSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export function copyFigures(folder, bases, source) {
  const read = (path) => JSON.parse(readFileSync(join(folder, path), 'utf8'))
  const { content } = read('automata.json')
  const selected = new Set()
  for (const { kind, id, path } of content) {
    if (kind === 'appearance3D') selected.add(read(path).base)
    if (kind === 'figure3D' && path.startsWith('base-figures/')) selected.add(id)
    if (kind === 'baseFigureTemplate3D' && path.startsWith('base-figures/')) selected.add(id)
  }
  for (const { id, template, content: figure, asset } of bases) {
    if (!selected.has(id)) continue
    for (const path of [template, figure.path, asset.path]) cpSync(source(path), join(folder, 'base-figures', path))
  }
}

if (import.meta.main) {
  const { automataBase } = await import('@automataframework/base-figures')
  copyFigures('public', automataBase, (path) => new URL(import.meta.resolve('@automataframework/base-figures/' + path)))
}
