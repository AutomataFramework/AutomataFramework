import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { automataBase } from '@automataframework/base-figures'
import { bakeModel, leakProblems, packGlb, readRgba } from '@automataframework/3d/bake'
import { readGlb, readSplats } from '@automataframework/3d/scene'
import { memoryFolder } from '@automataframework/core'
import { writePng } from '@automataframework/world-builder/pictures'
import { appearance, authorFigure, defaultAppearance, defaultTemplate, validateAppearance } from '../src/author.ts'
import { files } from './files.ts'
import { suppliedBytes } from './figure-input.ts'

const source = automataBase[1]
const paint = [70, 120, 244, 255]
function paintedTemplate() {
  const bytes = suppliedBytes[source.asset.path]!
  const end = 20 + bytes.readUInt32LE(12)
  const data = JSON.parse(bytes.toString('utf8', 20, end))
  const binary = bytes.subarray(end + 8)
  const pixels = new Uint8Array(2048 * 2048 * 4)
  // One painted texel in the 2x2 source block at the published eye highlight.
  pixels.set(paint, 4 * (1226 * 2048 + 1204))
  const texture = writePng({ width: 2048, height: 2048, pixels }, true)
  Object.assign(data.bufferViews[data.images[0].bufferView], { byteOffset: binary.length, byteLength: texture.length })
  const buffer = Buffer.concat([binary, texture])
  data.buffers[0].byteLength = buffer.length
  return { id: source.id, template: defaultTemplate(source.id), bytes: packGlb(data, buffer) }
}

test('a listed empty outfit resolves to the same garment list as a bare recipe', async () => {
  const entry = { kind: 'outfit3D', id: 'bare', path: 'bare.json' }
  const project = memoryFolder({
    'automata.json': Buffer.from(JSON.stringify({ content: [entry] })),
    'bare.json': Buffer.from(JSON.stringify({ format: 3, kind: entry.kind, id: entry.id, garments: [] })),
  })
  const recipe = defaultAppearance(source.id)
  const checked = await validateAppearance({ ...recipe, outfit: 'bare' }, 'actor.json', project)
  if (!checked.ok) throw Error(checked.problems[0]!.message)
  expect(checked.value.outfit).toEqual([])
  const missing = await validateAppearance({ ...recipe, outfit: null })
  expect(missing).toMatchObject({ ok: false, problems: [{ path: ['outfit'], fix: 'Use [] for a bare figure.' }] })
})

for (const name of ['bare', 'trousers', 'painted face']) {
  test(
    name === 'painted face'
      ? 'preserve painted eyes and dye transparent facial features'
      : 'bake the ' + name + ' figure',
    async () => {
      const recipe = defaultAppearance(source.id)
      recipe.outfit = []
      if (name === 'trousers') {
        const path = new URL('../../examples-3d/figure/public/content/keeper.json', import.meta.url)
        recipe.outfit = appearance(JSON.parse(readFileSync(path, 'utf8'))).outfit.filter(
          (item) => item.id === 'trousers',
        )
        expect(recipe.outfit).toHaveLength(1)
      }
      if (name === 'painted face') recipe.skin = '#885533'
      const base = name === 'painted face' ? paintedTemplate() : source.id
      const authored = await authorFigure(base, recipe, files)
      if (!authored.ok) throw Error(authored.problems[0]!.message)
      const model = readGlb(name, authored.value.bytes)
      if (!model.ok) throw Error(model.problems[0]!.message)
      expect(
        model.value.meshes
          .map((part) => (part.extras as { automataSlot: string }).automataSlot)
          .filter((slot) => slot !== 'covered'),
      ).toEqual(['body', ...recipe.outfit.map((item) => item.slot), ...Array<string>(6).fill('hair')])
      if (name === 'painted face') {
        const { pixels, width } = readRgba(model.value.meshes[0]!.material.texture!.bytes)
        const pixel = (x: number, y: number) =>
          Array.from(pixels.subarray(4 * (y * width + x), 4 * (y * width + x + 1)))
        expect(pixel(602, 613)).toEqual(paint)
        const skin = [136, 85, 51, 255]
        expect({
          cheek: pixel(204, 419),
          lip: pixel(174, 377),
          sclera: pixel(225, 423),
          iris: pixel(602, 622),
        }).toEqual({ cheek: skin, lip: skin, sclera: skin, iris: skin })
      }
      const baked = bakeModel(name, authored.value.bytes, {
        count: 48000,
        seed: 1,
        density: { face: 6, hands: 3 },
        names: { names: 'humanoid' },
        interpolateBindings: true,
      })
      if (!baked.ok) throw Error(baked.problems[0]!.message)
      expect(baked.layerReportError).toBeUndefined()
      const splats = readSplats(name, baked.value)
      if (!splats.ok) throw Error(splats.problems[0]!.message)
      expect(splats.value.splats[0]!.count).toBe(48000)
      const leaks = baked.layerLeaks!
      const problems = leakProblems(name, leaks, { width: 64, height: 128 })
      if (name === 'trousers') {
        expect(authored.value.layerLeaks).toHaveLength(0)
        expect(leaks).toHaveLength(0)
        expect(leaks.filter((leak) => leak.source === 'mesh')).toEqual([...authored.value.layerLeaks])
        expect(leaks.every((leak) => leak.inner === 'body' && leak.outer === recipe.outfit[0]!.slot)).toBe(true)
        expect(problems).toHaveLength(leaks.length)
      } else expect(problems).toHaveLength(0)
    },
    60000,
  )
}
