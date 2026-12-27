import { z } from 'zod'
import { oklab } from '../../colour/colour.ts'
import { palette } from '../../kinds/palette.ts'
import { field } from '../../fields/field.ts'
import { contentValue } from '../../content-set/read.ts'
import { paletteShader, paletteSnap } from '../shaders/palette-snap.ts'
import type { ScreenFilter } from '../../view/filters.ts'

const schema = z.strictObject({
  palette: field(z.string().min(1), { label: 'Palette', reference: 'palette', control: 'reference' }),
})
function swatches(colours: readonly string[], count: number) {
  const data = new Float32Array(count * 4)
  for (let index = 0; index < count; index++) {
    const hex = colours[index] ?? colours[0]!
    data.set([...oklab(hex), Number.parseInt(hex.slice(1), 16)], index * 4)
  }
  return data
}

/** Maps screen colours to a palette. */
export const paletteSnapFilter: ScreenFilter = {
  name: 'paletteSnap',
  space: 'scene',
  settings: { name: 'paletteSnap', schema, format: 1, path: 'filters/paletteSnap' },
  shader: paletteSnap,
  uniforms() {
    throw Error('Open the palette filter with the game files first.')
  },
  async open(manifest, read) {
    const files = await Promise.all(
      manifest.content
        .filter((item) => item.kind === 'palette')
        .map(async (item) => contentValue(palette, JSON.parse(await (await read(item.path)).text()))),
    )
    const count = Math.max(1, ...files.map((file) => file.colours.length))
    const palettes = new Map(files.map((file) => [file.id, swatches(file.colours, count)]))
    return {
      ...paletteSnapFilter,
      shader: paletteShader(count),
      uniforms(value) {
        const id = (value as z.infer<typeof schema>).palette
        const data = palettes.get(id)
        if (!data) throw Error('List the palette "' + id + '" in automata.json.')
        return data
      },
    }
  },
}
