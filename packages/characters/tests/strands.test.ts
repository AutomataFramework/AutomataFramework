import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bindCloth, appearance } from '../src/author.ts'
import { garmentSupports } from '../src/garment-contact/worn.ts'
import { fitOutfit3D } from '../src/outfit/outfit.ts'
import { hatRecipe } from './hair-replay.ts'
import { shapeBody } from './files.ts'
import { fitting3D } from '../src/garment-drape/fitting.ts'
import { fitHair3D } from '../src/hair/hair-build.ts'

for (const name of ['keeper', 'watchman']) {
  const recipe = appearance(
    JSON.parse(readFileSync(new URL('./fixtures/author/' + name + '.json', import.meta.url), 'utf8')),
  )
  const body = shapeBody(recipe.base, recipe.body)
  test(name + ' measures fitted rows across lining, layers, pieces and wisps, excluding scalp and lashes', () => {
    const fitting = fitting3D(body)
    const hair = fitHair3D(body, recipe.hair, fitting.figure())
    const { strandIds, strandArc, positions, rigid, layers, solidVertices } = hair
    const solid = 16 + recipe.hair.locks * 2 + (recipe.hair.pieces?.length ?? 0)
    assert.equal(strandIds.length, positions.length / 3)
    assert.equal(strandArc.length, strandIds.length)
    assert.equal(new Set(strandIds).size, solid + 1)
    assert.ok(layers.length > 2)
    for (const vertex of rigid) {
      assert.equal(strandIds[vertex], 0xffff)
      assert.equal(strandArc[vertex], 0)
    }
    let start = strandIds.findIndex((id) => id !== 0xffff)
    for (let id = 0; id < solid; id++) {
      let length = 0
      const center = (index: number, axis: number) =>
        (positions[index * 3 + axis]! + positions[index * 3 + axis + 3]! + positions[index * 3 + axis + 6]!) / 3
      for (let row = 0; row < 12; row++, start += 3) {
        if (row) length += Math.hypot(...[0, 1, 2].map((axis) => center(start, axis) - center(start - 3, axis)))
        for (let v = start; v < start + 3; v++) {
          assert.equal(strandIds[v], id)
          assert.ok(Math.abs(strandArc[v]! - length) < 1e-6)
        }
      }
      assert.ok(length > 0)
    }
    assert.equal(start, solidVertices)
    const empty = fitOutfit3D(fitting, [])
    const { particles, hair: binding } = bindCloth(empty, hair)
    const withoutWisps = strandIds.slice()
    withoutWisps.fill(0xffff, solidVertices)
    assert.deepEqual(particles, bindCloth(empty, { ...hair, strandIds: withoutWisps }).particles)
    const depth = (vertex: number) => {
      let value = 0
      for (let slot = vertex * 4; slot < vertex * 4 + 4; slot++) {
        const node = particles[binding['_CLOTH_PARTICLES'][slot]!]!
        assert.ok(node.kind === 'spring' && node.depth !== undefined)
        value += binding['_CLOTH_WEIGHTS'][slot]! * node.depth
      }
      return value
    }
    for (let wisp = 0; wisp < 10; wisp++) {
      const lock = 16 + recipe.hair.locks + Math.floor((wisp * recipe.hair.locks) / 10)
      const parent = hair.pins[lock * 3]! + 8 * 3
      for (let offset = 0; offset < 9; offset++) {
        const vertex = solidVertices + wisp * 9 + offset
        const source = parent + offset
        assert.equal(strandIds[vertex], lock)
        assert.ok(strandArc[vertex]! > 0)
        assert.equal(strandArc[vertex], strandArc[source])
        assert.ok(depth(vertex) > 0)
        assert.equal(depth(vertex), depth(source))
        for (const slots of Object.values(binding))
          assert.deepEqual(slots.slice(vertex * 4, vertex * 4 + 4), slots.slice(source * 4, source * 4 + 4))
      }
    }
  })
  if (name === 'keeper')
    test('Keeper binds the fitted separates hat without restraining the lower locks', () => {
      const fitting = fitting3D(body)
      const outfit = hatRecipe()
      const garment = fitOutfit3D(fitting, outfit)
      const supports = garmentSupports(body, garment.layers, outfit)
      const hair = fitHair3D(body, recipe.hair, fitting.figure(), false, supports)
      const { particles, hair: binding } = bindCloth(garment, hair)
      const roots = particles.filter((node) => node.kind === 'spring' && node.region === 'hair' && node.depth === 0)
      assert.ok(roots.length > 0 && roots.length <= 12)
      for (let vertex = 0; vertex < hair.positions.length / 3; vertex++) {
        if (hair.positions[vertex * 3 + 1]! < supports.hat!.brimY - 0.005) continue
        for (let slot = 4 * vertex; slot < 4 * vertex + 4; slot++) {
          if (!binding['_CLOTH_WEIGHTS'][slot]) continue
          const node = particles[binding['_CLOTH_PARTICLES'][slot]!]!
          assert.ok(node.kind === 'spring' && (node.pinned || node.cap === 0))
        }
      }
      let freeTips = 0
      for (let i = 0; i < hair.pins.length; i += 3) {
        const start = hair.pins[i]!
        const height =
          (hair.positions[3 * start + 1]! + hair.positions[3 * start + 4]! + hair.positions[3 * start + 7]!) / 3
        const covered = height >= supports.hat!.brimY - 1e-6
        for (const slot of [0, 2]) {
          const root = binding['_CLOTH_PARTICLES'][4 * start + slot]!
          for (let level = 0; level < 4; level++) {
            const node = particles[root + level]!
            assert.ok(node.kind === 'spring')
            assert.equal(node.cap, covered && level < 2 ? 0 : undefined)
          }
        }
        const tip = start + 33
        if (hair.positions[3 * tip + 1]! >= supports.hat!.brimY) continue
        for (let slot = 4 * tip; slot < 4 * tip + 4; slot++) {
          const node = particles[binding['_CLOTH_PARTICLES'][slot]!]!
          if (node.kind === 'spring' && node.cap === undefined && binding['_CLOTH_WEIGHTS'][slot]! > 0) freeTips++
        }
      }
      assert.ok(freeTips > 0)
    })
}
