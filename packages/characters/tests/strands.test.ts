import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { appearance } from '../src/author.ts'
import { shapeBody } from './files.ts'
import { fitting3D } from '../src/garment-drape/fitting.ts'
import { fitHair3D } from '../src/hair/hair-build.ts'

for (const name of ['keeper', 'watchman']) {
  const recipe = appearance(
    JSON.parse(readFileSync(new URL('./fixtures/author/' + name + '.json', import.meta.url), 'utf8')),
  )
  const body = shapeBody(recipe.base, recipe.body)
  test(name + ' measures fitted rows across lining, layers, pieces and wisps, excluding scalp and lashes', () => {
    const { strandIds, strandArc, positions, rigid, layers } = fitHair3D(body, recipe.hair, fitting3D(body).figure())
    const solid = 16 + recipe.hair.locks * 2 + (recipe.hair.pieces?.length ?? 0)
    assert.equal(strandIds.length, positions.length / 3)
    assert.equal(strandArc.length, strandIds.length)
    assert.equal(new Set(strandIds).size, solid + 10 + 1)
    assert.ok(layers.length > 2)
    for (const vertex of rigid) {
      assert.equal(strandIds[vertex], 0xffff)
      assert.equal(strandArc[vertex], 0)
    }
    let start = strandIds.findIndex((id) => id !== 0xffff)
    for (let id = 0; id < solid + 10; id++) {
      let length = 0
      const center = (index: number, axis: number) =>
        (positions[index * 3 + axis]! + positions[index * 3 + axis + 3]! + positions[index * 3 + axis + 6]!) / 3
      for (let row = 0; row < (id < solid ? 12 : 3); row++, start += 3) {
        if (row) length += Math.hypot(...[0, 1, 2].map((axis) => center(start, axis) - center(start - 3, axis)))
        for (let v = start; v < start + 3; v++) {
          assert.equal(strandIds[v], id)
          assert.ok(Math.abs(strandArc[v]! - length) < 1e-6)
        }
      }
      assert.ok(length > 0)
    }
  })
}
