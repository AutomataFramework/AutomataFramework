import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { clamp, smoothStep } from '@automataframework/core'
import { loadStockTextures } from '../../../src/look/textures.ts'
import { stockMaterial } from '../../../src/look/stock.ts'
import { createHash } from 'node:crypto'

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
  const [across, along] = stockMaterial(name).repeat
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

// SHA-256 of the former generator's roughness channel at f555a58b.
const roughnessBytes = {
  brick: '302b0b70cf91441e1f1e581c1fb002e0dec837045c3ea7d864670b2489590fdf',
  plaster: '11c49cffabb903010a8fbc99357239569fedb323d25fb5e5b9eb83ce379c3e88',
  cobble: '85cd5d89736ac41e0658b5e0e86119226c7c0d28913e698f2e8832c5009529f3',
  wood: '9d34905063b4d202a97ab03fa665022c0ea8db305cafb80c2719821fb0cb4d84',
  iron: '61939cd96769a96487c9997f36831c0782a2dad978b39b9b1b6b3d94b24f8090',
  brass: '10f003fc4e92d47699c8cc6a53b2169ed7b62f36103f4e32b52bb658d26c1ca8',
  slate: '9fb1d59adee07c05e39e6dae0f37014b72357142c580c8d94fee566692c34a7b',
  stone: '57fe013d7028bb642554c28a50f2183d3c4301452f832021078934a74545f0cb',
}
for (const name of names)
  test(name + ' preserves tile roughness and one minus joint', () => {
    const factor = stockMaterial(name).roughness
    const colour = pictures[name + '-colour']!.bytes
    const grey = pictures[name + '-roughness']!.bytes
    const maximum = Math.round(factor * 255)
    expect(readFileSync(new URL('SOURCE.md', directory), 'utf8')).toContain('| ' + maximum + '/255 |')
    const restored = new Uint8Array(grey.length / 4)
    for (let i = 0; i < grey.length; i += 4) {
      if (colour[i + 3] !== mask(name, i / 4)) throw Error('Wrong tint mask at ' + i / 4)
      restored[i / 4] = Math.round(grey[i + 1]! * factor)
    }
    expect(createHash('sha256').update(restored).digest('hex')).toBe(roughnessBytes[name])
  })
