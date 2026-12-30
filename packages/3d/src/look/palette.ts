import type { Manifest } from '@automataframework/core'
import { paletteSnapFilter } from '@automataframework/core/render'
import stock from '@automataframework/core/presets/palettes/automata56.json' with { type: 'json' }

export function stockPalette(manifest: Manifest) {
  if (manifest.content.some(({ kind, id }) => kind === stock.kind && id === stock.id)) return
  const content = [{ kind: stock.kind, id: stock.id, path: 'automata56.json' }]
  return paletteSnapFilter.open!({ ...manifest, content }, async () => new Blob([JSON.stringify(stock)]))
}
