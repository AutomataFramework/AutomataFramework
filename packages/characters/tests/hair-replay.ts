import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { appearance, outfit } from '../src/author.ts'
import { readContent } from '@automataframework/core'
import { fitting3D } from '../src/garment-drape/fitting.ts'
import { garmentSupports } from '../src/garment-support/worn.ts'
import { fitOutfit3D } from '../src/outfit/outfit.ts'
import { fitHair3D } from '../src/hair/hair-build.ts'
import { shapeBody } from './files.ts'

export function hatRecipe() {
  const file = './fixtures/outfits/separates.json'
  const checked = readContent(outfit, JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')), { file })
  if (!checked.ok) throw Error(checked.problems[0]!.message)
  return checked.value.garments.filter((item) => item.panels.some((panel) => panel.on === 'hat'))
}

export function cardBytes() {
  const path = new URL('./fixtures/author/keeper.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
  const body = shapeBody(recipe.base, recipe.body)
  const fitting = fitting3D(body)
  const coat = recipe.outfit.filter((item) => item.slot === 'coat')
  const meshes = [[], coat, hatRecipe()].map((items) => {
    const garment = fitOutfit3D(fitting, items)
    return fitHair3D(body, recipe.hair, fitting.figure(), true, garmentSupports(body, garment.layers, items))
  })
  return Buffer.concat(meshes.map(bytes))
}

function bytes(hair: ReturnType<typeof fitHair3D>) {
  assert.deepEqual(
    hair.layers.map((part) => part.layer),
    [0, 1, 2, 3, 4, 5],
  )
  assert.deepEqual(
    hair.layers.map((part) => part.afterFinish),
    [false, true, true, true, true, true],
  )
  const centres = hair.layers.slice(2).map(({ indices }) => {
    const vertices = [...new Set(indices)]
    assert.ok(vertices.every((index) => hair.rigid.includes(index)))
    return [0, 1].map((axis) => vertices.reduce((sum, i) => sum + hair.positions[3 * i + axis]!, 0) / vertices.length)
  })
  assert.ok(centres[0]![0]! < 0 && centres[2]![0]! > 0)
  assert.ok(centres[0]![1]! > centres[1]![1]! && centres[2]![1]! > centres[3]![1]!)
  return Buffer.concat(
    [
      hair.positions,
      hair.normals,
      new Float32Array(hair.coordinates),
      ...hair.layers.map(({ layer, indices }) => new Uint32Array([layer, ...indices])),
    ].map((values) => Buffer.from(values.buffer)),
  )
}
