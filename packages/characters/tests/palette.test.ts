import { memoryFolder } from '@automataframework/core'
import { files } from './files.ts'
import { automataBase } from '@automataframework/base-figures'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readRgba } from '@automataframework/3d/bake'
import { readGlb } from '@automataframework/3d/scene'
import { defaultAppearance, validateAppearance, authorFigure } from '../src/author.ts'
const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

test(
  'RST-110 custom colours constrain every authored texel and give identical figure bytes',
  { timeout: 60000 },
  async () => {
    const recipe = defaultAppearance(automataBase[0].id)
    recipe.colours = { palette: 'ink.json' }
    const colours = [
      ...new Set([
        ...recipe.outfit.flatMap((item) => Object.values(item.fabric)),
        recipe.hair.base,
        recipe.hair.highlight,
        '#ffffff',
      ]),
    ]
    const file = 'figure.json'
    const project = memoryFolder({ 'ink.json': new TextEncoder().encode(JSON.stringify(colours)) })
    const rejected = await validateAppearance({ ...recipe, skin: '#fffefe' }, file, project)
    assert.ok(!rejected.ok)
    assert.match(rejected.problems[0]!.message, /nearest colour is #ffffff/)
    const accepted = await validateAppearance(recipe, file, project)
    assert.ok(accepted.ok)
    async function compile() {
      const result = await authorFigure(recipe.base, recipe, { ...files, project })
      if (!result.ok) throw Error(JSON.stringify(result.problems))
      return result.value.bytes
    }
    const bytes = await compile()
    assert.equal(hash(bytes), hash(await compile()))
    const model = readGlb(recipe.id, bytes)
    assert.ok(model.ok)
    const allowed = new Set(colours.map((hex) => parseInt(hex.slice(1), 16)))
    for (const mesh of [model.value.meshes[0]!, ...model.value.meshes.slice(-5, -3)]) {
      const texture = mesh.material.texture!
      const { pixels } = readRgba(texture.bytes)
      for (let i = 0; i < pixels.length; i += 4)
        if (!allowed.has(pixels[i]! * 65536 + pixels[i + 1]! * 256 + pixels[i + 2]!))
          throw Error('Off-palette texel ' + i / 4 + ' in texture ' + texture.index)
      if (texture.index) assert.ok(pixels.some((value, i) => i % 4 === 3 && value > 0 && value < 255))
    }
  },
)
