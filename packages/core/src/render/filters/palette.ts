import { z } from 'zod'
import { oklab } from '../../colour/colour.ts'
import { palette } from '../../kinds/palette.ts'
import { field } from '../../fields/field.ts'
import { contentValue } from '../../content-set/read.ts'
import { snapColour } from '../shaders/palette-snap.ts'
import type { ShaderSource } from '../contract/types.ts'
import { loadedIn } from '../../content/load-game-content.ts'
import type { SimulationHost } from '../../world/host.ts'
import type { FilterEntry, ScreenFilter } from '../../view/filters.ts'

function paletteShader(count: number): ShaderSource {
  return {
    name: 'palette snap',
    features: ['TABLE', 'DITHER'],
    parameters: [],
    inputs: [
      { name: 'picture', type: 'texture' },
      { name: 'swatches', type: 'vec4', length: count },
      { name: 'table', type: 'texture', feature: 'TABLE' },
      { name: 'strength', type: 'f32', feature: 'DITHER' },
    ],
    build: (context) => snapColour(count, context),
  }
}
export const paletteSnap: ShaderSource = paletteShader(16)

const schema = z.strictObject({
  dither: field(z.number().min(0).max(1).optional(), { label: 'Dither', unit: 'share' }),
  palette: field(z.string().min(1), { label: 'Palette', reference: 'palette', control: 'reference' }),
})
function swatches(colours: readonly string[], count: number) {
  const data = new Float32Array(count * 4 + 1)
  for (let index = 0; index < count; index++) {
    const hex = colours[index] ?? colours[0]!
    data.set([...oklab(hex), Number.parseInt(hex.slice(1), 16)], index * 4)
  }
  return { data, scale: colours.length ** (-1 / 3) }
}

/** Maps screen colours to a palette. */
export const paletteSnapFilter: ScreenFilter & { live: typeof live } = {
  live,
  name: 'paletteSnap',
  space: 'scene',
  settings: { name: 'paletteSnap', schema, format: 1, path: 'filters/paletteSnap' },
  shader: paletteSnap,
  features(value, access) {
    const { dither = 0 } = value as z.infer<typeof schema>
    return [...(access.paletteTable === 64 ? ['TABLE'] : []), ...(dither > 0 ? ['DITHER'] : [])]
  },
  uniforms() {
    throw Error('Open the palette filter with the game files first.')
  },
  async open(manifest, read) {
    const files = await Promise.all(
      manifest.content
        .filter((item) => item.kind === 'palette')
        .map(async (item) => contentValue(palette, JSON.parse(await (await read(item.path)).text()))),
    )
    return opened(files)
  },
}

function live(host: SimulationHost | undefined, entries: readonly FilterEntry[]) {
  const current = host && loadedIn(host)?.current
  if (!current) return
  const active = entries.filter(({ name }) => name === paletteSnapFilter.name)
  const ids = active.map(({ settings }) => (settings as z.infer<typeof schema>).palette)
  if (!ids.length || ids.some((id) => !current.hashes[id])) return
  return {
    key: ids.map((id) => current.hashes[id]).join('/'),
    open: () => opened(ids.map((id) => current.get(palette, id))),
  }
}
function opened(files: readonly { id: string; colours: readonly string[] }[]): ScreenFilter {
  const count = Math.max(1, ...files.map((file) => file.colours.length))
  const palettes = new Map(files.map((file) => [file.id, swatches(file.colours, count)]))
  return {
    ...paletteSnapFilter,
    shader: paletteShader(count),
    uniforms(value) {
      const { palette: id, dither = 0 } = value as z.infer<typeof schema>
      const found = palettes.get(id)
      if (!found) throw Error('List the palette "' + id + '" in automata.json.')
      found.data[count * 4] = dither * found.scale
      return found.data
    },
  }
}
