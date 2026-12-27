import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { clamp, smoothStep } from '@automataframework/core'
import { loadStockTextures } from '../../../src/look/textures.ts'
import { modernMaterials } from '../../../src/modern/materials/settings.ts'

const directory = new URL('../../../presets/textures/', import.meta.url)
const names = ['brick', 'plaster', 'cobble', 'wood', 'iron', 'brass', 'slate', 'stone'] as const
const materials = [...names, 'concrete', 'tile', 'shutter', 'canvas', 'fabric', 'asphalt', 'stucco']
const keys = materials.flatMap((name) => ['colour', 'normal', 'roughness'].map((kind) => name + '-' + kind))
let total = 0
const pictures = await loadStockTextures(
  async (path) => {
    const bytes = readFileSync(new URL(path, directory))
    total += bytes.length
    return new Blob([bytes])
  },
  [...keys, 'brick-colour'],
)

test('45 stock pictures fit in 2.5 MiB and each key loads once', () => {
  expect(
    readdirSync(directory)
      .filter((path) => path.endsWith('.png'))
      .toSorted(),
  ).toEqual(keys.map((key) => key.replace('-', '.') + '.png').toSorted())
  expect(total).toBeLessThanOrEqual(2.5 * 1024 * 1024)
  expect(readFileSync(new URL('SOURCE.md', directory), 'utf8')).toContain(total.toLocaleString('en-US') + ' bytes')
})

function seam(bytes: Uint8Array, step: number, channel: number) {
  let border = 0,
    inside = 0
  for (let pixel = 0; pixel < 256 * 256; pixel++) {
    const last = Math.floor(pixel / step) % 256 === 255
    const next = pixel + (last ? -255 : 1) * step
    const delta = Math.abs(bytes[pixel * 4 + channel]! - bytes[next * 4 + channel]!)
    if (last) border = Math.max(border, delta)
    else inside = Math.max(inside, delta)
  }
  return border - inside
}

for (const key of keys)
  test(key + ' wraps in every channel on both axes', () => {
    const { width, height, bytes } = pictures[key]!
    expect([width, height]).toEqual([256, 256])
    for (const step of [1, width])
      for (let channel = 0; channel < 4; channel++) expect(seam(bytes, step, channel)).toBeLessThanOrEqual(0)
  })

// The original tile stores only the blended tone. Recover joint independently from the block geometry.
const blocks = {
  brick: [4, 10],
  cobble: [6, 6],
  stone: [2, 4],
  slate: [4, 4],
  wood: [8, 1],
} as const
function mask(name: (typeof names)[number], index: number) {
  if (name === 'iron' || name === 'brass' || name === 'plaster') return 255
  const [columns, rows] = blocks[name]
  const [across, along] = modernMaterials[name].repeat!
  const row = (((index >> 8) + 0.5) * rows) / 256
  const offset = name === 'wood' || name === 'slate' ? 0 : (Math.floor(row) % 2) / 2
  const column = (((index % 256) + 0.5) * columns) / 256 + offset
  const dx = 2 * Math.abs((column % 1) - 0.5)
  const dy = 2 * Math.abs((row % 1) - 0.5)
  const edge = Math.min((1 - dx) / (columns * across), (1 - dy) / (rows * along))
  const crown = 1 - Math.sqrt(dx ** 4 + dy ** 4)
  return Math.round(
    255 * smoothStep(clamp(name === 'cobble' ? crown / 0.34 : edge / (name === 'brick' ? 0.032 : 0.024))),
  )
}

for (const name of names)
  test(name + ' preserves tile roughness and one minus joint', () => {
    const generated = modernMaterials[name].normal!.bytes
    const colour = pictures[name + '-colour']!.bytes
    const grey = pictures[name + '-roughness']!.bytes
    const maximum = generated.reduce((high, value, i) => (i % 4 === 3 ? Math.max(high, value) : high), 0)
    expect(readFileSync(new URL('SOURCE.md', directory), 'utf8')).toContain('| ' + maximum + '/255 |')
    let error = 0
    for (let i = 0; i < generated.length; i += 4) {
      const alpha = generated[i + 3]!
      const rough = grey[i + 1]!
      if (rough === 255 && alpha !== maximum) throw Error('Clipped roughness at ' + i / 4)
      if (colour[i + 3] !== mask(name, i / 4)) throw Error('Wrong tint mask at ' + i / 4)
      error = Math.max(error, Math.abs((rough * maximum) / 255 - alpha))
    }
    expect(error).toBeLessThanOrEqual(1)
  })
