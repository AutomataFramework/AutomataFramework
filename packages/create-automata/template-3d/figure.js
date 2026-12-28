import { cpSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export function copyFigures(folder, bases, source) {
  const read = (path) => JSON.parse(readFileSync(join(folder, path), 'utf8'))
  const { content, assets = [] } = read('automata.json')
  for (const { path } of [...content, ...assets]) {
    if (!path.startsWith('base-figures/clips/')) continue
    if (!/^base-figures\/clips\/[a-z0-9-]+\/[a-z0-9-]+\.(json|glb)$/.test(path))
      throw Error('Invalid clip path ' + path)
    cpSync(source(path.slice('base-figures/'.length)), join(folder, path))
  }
  const selected = new Set()
  for (const { kind, id, path } of content) {
    if (kind === 'appearance3D') selected.add(read(path).base)
    if (kind === 'figure3D' && path.startsWith('base-figures/')) selected.add(id)
    if (kind === 'baseFigureTemplate3D' && path.startsWith('base-figures/')) selected.add(id)
  }
  for (const { id, template, content: figure, asset } of bases) {
    if (!selected.has(id)) continue
    const animated = content.some(
      (row) => row.kind === 'figure3D' && row.id === id && row.path.startsWith('base-figures/clips/'),
    )
    const paths = animated ? [template, asset.path] : [template, figure.path, asset.path]
    for (const path of paths) cpSync(source(path), join(folder, 'base-figures', path))
  }
}

if (import.meta.main) {
  const { automataBase } = await import('@automataframework/base-figures')
  copyFigures('public', automataBase, (path) => new URL(import.meta.resolve('@automataframework/base-figures/' + path)))
}
