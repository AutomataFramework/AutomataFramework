import { automataBase3D } from '@automataframework/base-3d'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { readRgba3D } from '@automataframework/3d/bake'
import { readGlb3D } from '@automataframework/3d/scene'
import { defaultAppearance3D, validateAppearance3D, authorFigure3D } from '../src/author.ts'
const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

test(
  'RST-110 custom colours constrain every authored texel and give identical figure bytes',
  { timeout: 60000 },
  () => {
    const folder = mkdtempSync(join(tmpdir(), 'art-'))
    try {
      const recipe = defaultAppearance3D(automataBase3D[0].id)
      recipe.colours = { palette: 'ink.json' }
      const colours = [
        ...new Set([
          ...recipe.outfit.flatMap((item) => Object.values(item.fabric)),
          recipe.hair.base,
          recipe.hair.highlight,
          '#ffffff',
        ]),
      ]
      writeFileSync(join(folder, 'ink.json'), JSON.stringify(colours))
      const file = join(folder, 'figure.json')
      const rejected = validateAppearance3D({ ...recipe, skin: '#fffefe' }, file)
      assert.ok(!rejected.ok)
      assert.match(rejected.problems[0]!.message, /nearest colour is #ffffff/)
      const accepted = validateAppearance3D(recipe, file)
      assert.ok(accepted.ok)
      function compile() {
        const result = authorFigure3D(recipe.base, recipe, folder)
        if (!result.ok) throw Error(JSON.stringify(result.problems))
        return result.value.bytes
      }
      const bytes = compile()
      assert.equal(hash(bytes), hash(compile()))
      const model = readGlb3D(recipe.id, bytes)
      assert.ok(model.ok)
      const { pixels } = readRgba3D(model.value.meshes[0]!.material.texture!.bytes)
      const allowed = new Set(colours.map((hex) => parseInt(hex.slice(1), 16)))
      for (let i = 0; i < pixels.length; i += 4)
        if (!allowed.has(pixels[i]! * 65536 + pixels[i + 1]! * 256 + pixels[i + 2]!))
          throw Error('Off-palette atlas texel ' + i / 4)
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  },
)
